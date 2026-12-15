import React, { useState, useRef, useEffect, useMemo, useCallback, memo } from "react";
import { lockBodyScroll } from "@/lib/scroll-lock";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { countReplies } from "./discovery";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUp, ArrowUpRight, CornerDownRight, MessageCircle, X, Eye, Pencil, Flag, Pin } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { selectionChanged, lightImpact } from "@/lib/native/haptics";
import { toast } from "@/components/ui/use-toast";
import ReplyTree, { ReplyComposer } from "@/components/forum/ReplyTree";
import ReactionPicker from "@/components/forum/ReactionPicker";
import ForumMedia from "@/components/forum/ForumMedia";
import { MarkdownBody } from "@/lib/markdown";
import UserAvatar from "./UserAvatar";
import UserProfileHoverCard from "./UserProfileHoverCard";
import AuthorBadge from "./AuthorBadge";
import AuthorMeta from "./AuthorMeta";
import UserAchievements from "./UserAchievements";
import { ShareButton, SaveButton } from "./ShareSaveButtons";
import { getCategoryMeta, getEngagement, timeAgo, parseForumDate } from "./forumHelpers";

function findReply(replies, target) {
  if (!target) return null;
  for (const reply of replies) {
    if (reply.id === target) return reply;
    const nested = reply.replies && findReply(reply.replies, target);
    if (nested) return nested;
  }
  return null;
}

// A sliver of the terraces, printed into the post header.
function Terrace() {
  return (
    <svg className="rlt-terrace" viewBox="0 0 420 160" aria-hidden="true" fill="none">
      <defs>
        <pattern id="rlt-seating" width="9" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
          <path d="M0 1h5m1 4h2" stroke="#ffcf87" strokeWidth="2" />
        </pattern>
        <pattern id="rlt-lamps" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="2.4" fill="#fff6ce" />
        </pattern>
        <linearGradient id="rlt-flood" x1="0" x2=".2" y1="0" y2="1">
          <stop stopColor="#ffc271" stopOpacity=".62" /><stop offset="1" stopColor="#ffab28" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 160Q245 150 420 18V160Z" fill="url(#rlt-seating)" opacity=".65" />
      <path d="M0 154Q245 144 420 12M96 160Q340 115 420 44" stroke="#ffbb67" strokeWidth="2" />
      <path d="M20 144Q240 134 420 0" stroke="#ff7756" strokeWidth="3" strokeDasharray="12 4" />
      <path d="m241 26 55-17 94 136H89Z" fill="url(#rlt-flood)" />
      <path d="m277 32 17 56M258 37l18 61m2-4 13-16-23-12 13-17-23-10" stroke="#c79064" strokeWidth="2" />
      <g transform="translate(238 23) rotate(-17)">
        <rect width="63" height="21" fill="url(#rlt-lamps)" />
      </g>
    </svg>
  );
}

const ThreadDetailModal = memo(function ThreadDetailModal({
  post, jumpReplyId, onClose, isAuthenticated, user, appReady, isSubmitting, replyDraft,
  onUpdateReply, onReply, onEditPost, replyApi, activeReplyDraft,
  authorPostCounts, authorReplyCounts, resolveAvatar, resolveMeta, reactionProfiles,
}) {
  const meta = getCategoryMeta(post.category);
  const MetaIcon = meta.icon;
  const engagement = getEngagement(post);
  const replies = useMemo(() => post.replies || [], [post.replies]);
  const replyCount = useMemo(() => countReplies(post), [post]);
  const panelRef = useRef(null);
  const queryClient = useQueryClient();
  const reduce = useReducedMotion();
  const viewport = useRef(null);
  const comments = useRef(null);
  const progress = useRef(null);
  // Flat order also exposes deeply nested matches, normally folded on arrival.
  const [newest, setNewest] = useState(Boolean(jumpReplyId));
  const [uploading, setUploading] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const target = useMemo(() => findReply(replies, replyApi?.activeReplyId), [replies, replyApi?.activeReplyId]);
  const author = resolveMeta?.(post.user_id);
  const reactMutation = useMutation({
    mutationFn: (emoji) => base44.functions.invoke("forumAction", { action: "react", postId: post.id, emoji }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["forumPosts"] });
      queryClient.invalidateQueries({ queryKey: ["forumAvatars"] });
      queryClient.invalidateQueries({ queryKey: ["dailyMissions"] });
      const reward = res?.data?.reward;
      if (reward) toast({ title: `+${reward.xp} XP · +${reward.chips} chips`, description: reward.rank });
    },
  });
  const onReact = (emoji) => { if (!reactMutation.isPending) reactMutation.mutate(emoji); };
  const isOwner = isAuthenticated && user?.id && String(post.user_id) === String(user.id);
  const isEdited = post.updated_date && post.updated_date !== post.created_date;
  const [reportOpen, setReportOpen] = useState(false);
  const reportRef = useRef(null);
  useEffect(() => {
    if (!reportOpen) return;
    const handler = (e) => { if (reportRef.current && !reportRef.current.contains(e.target)) setReportOpen(false); };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [reportOpen]);

  // Lock body scroll (ref-counted — the compose sheet can open on top of this
  // modal, and independent overflow writes raced each other on close).
  useEffect(() => {
    const opener = document.activeElement;
    const unlock = lockBodyScroll();
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      unlock();
      if (document.activeElement === document.body) opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const handleKeys = (event) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing || !panelRef.current?.contains(event.target)) return;
    if (event.key === "Escape") {
      if (reportOpen) {
        setReportOpen(false);
        reportRef.current?.querySelector("button")?.focus();
      } else onClose();
    }
    if (event.key !== "Tab") return;
    const fields = Array.from(panelRef.current.querySelectorAll("button:not(:disabled), a[href], textarea, input, select, [tabindex='0']"))
      .filter((node) => node.tabIndex >= 0 && node.offsetParent !== null);
    const first = fields[0];
    const last = fields.at(-1);
    if (event.shiftKey && (event.target === first || event.target === panelRef.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  // The visual viewport shrinks with the software keyboard on iOS even when
  // the layout viewport does not. Keep the actual editor inside the visible area.
  useEffect(() => {
    const view = window.visualViewport;
    const panel = panelRef.current;
    if (!view || !panel) return;
    const resize = () => {
      if (view.scale !== 1) return;
      panel.style.setProperty("--reader-height", view.height + "px");
      panel.style.setProperty("--reader-offset", view.offsetTop + "px");
    };
    resize();
    view.addEventListener("resize", resize);
    view.addEventListener("scroll", resize);
    return () => {
      view.removeEventListener("resize", resize);
      view.removeEventListener("scroll", resize);
    };
  }, []);

  useEffect(() => {
    const container = viewport.current;
    const update = () => {
      const distance = container.scrollHeight - container.clientHeight;
      const fraction = distance > 0 ? Math.min(1, Math.max(0, container.scrollTop / distance)) : 0;
      if (progress.current) progress.current.style.transform = `scaleX(${fraction})`;
      setScrolled(container.scrollTop > 76);
    };
    update();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(container);
    observer?.observe(container.firstElementChild);
    container.addEventListener("scroll", update, { passive: true });
    return () => {
      observer?.disconnect();
      container.removeEventListener("scroll", update);
    };
  }, []);

  useEffect(() => {
    if (!jumpReplyId) return;
    const frame = requestAnimationFrame(() => {
      const container = viewport.current;
      const match = container?.querySelector('[data-jump-reply="true"]');
      if (!match) return;
      match.focus({ preventScroll: true });
      container.scrollTop += match.getBoundingClientRect().top - container.getBoundingClientRect().top - 64;
    });
    return () => cancelAnimationFrame(frame);
  }, [jumpReplyId]);

  const jump = (toTop) => {
    selectionChanged();
    const container = viewport.current;
    const dest = toTop ? container : comments.current;
    dest.focus({ preventScroll: true });
    const top = toTop ? 0 : dest.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  };
  const focusComposer = useCallback(() => {
    panelRef.current?.querySelector("#thread-reply")?.focus({ preventScroll: true });
  }, []);
  const title = post.title || "Discussion thread";

  return (
    <>
      <motion.div aria-hidden="true" className="rlt-reader-backdrop" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0 : 0.18 }} />
      <motion.div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true"
        aria-labelledby="community-thread-title" onKeyDown={handleKeys}
        className="community-thread rlt-reader"
        initial={reduce ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
        transition={{ duration: reduce ? 0 : 0.26, ease: [0.16, 1, 0.3, 1] }}>
        <div className="rlt-reader-bar">
          <button type="button" className="rlt-reader-close" onClick={() => { lightImpact(); onClose(); }}
            aria-label="Close thread" title="Close thread"><X size={21} /></button>
          <div className="rlt-reader-caption">
            {scrolled ? <span>{title}</span> : <><MetaIcon size={16} /><span>{meta.label}</span></>}
          </div>
          <button type="button" onClick={() => jump(scrolled)}
            aria-label={scrolled ? "Back to original post" : "Go to replies"} title={scrolled ? "Back to original post" : "Go to replies"}>
            {scrolled ? <ArrowUp size={18} /> : <><MessageCircle size={17} />{replyCount}</>}
          </button>
          <ShareButton post={post} />
          <SaveButton post={post} />
          <span ref={progress} className="rlt-reader-progress" aria-hidden="true" />
        </div>
        <div ref={viewport} className="rlt-reader-viewport ios-scroll cmd-scrollbar" tabIndex={0}
          aria-label="Post and replies" role="region">
          <div>
            <article className="rlt-original">
              <div className="rlt-original-lead">
                <Terrace />
                <div className="rlt-original-label">
                  {post.is_pinned && <span><Pin size={13} /> Pinned</span>}
                  <time title={parseForumDate(post.created_date)?.toLocaleString("en-AU")}>{timeAgo(post.created_date)}</time>
                  {isEdited && <span>Edited</span>}
                  <span><Eye size={14} /> {engagement.views} {engagement.views === 1 ? "view" : "views"}</span>
                </div>
                <h2 id="community-thread-title">{title}</h2>
                <div className="rlt-original-byline">
                  <UserProfileHoverCard name={post.author_name} meta={author} authorPostCounts={authorPostCounts} authorReplyCounts={authorReplyCounts}>
                    <UserAvatar name={post.author_name} size="lg" src={resolveAvatar ? resolveAvatar(post.user_id, post.author_avatar) : post.author_avatar} />
                  </UserProfileHoverCard>
                  <div>
                    <div className="rlt-original-name">
                      <strong>{post.author_name || "Anonymous"}</strong>
                      <AuthorBadge name={post.author_name} authorPostCounts={authorPostCounts} />
                      <UserAchievements isMe={user && String(post.user_id) === String(user.id)} />
                    </div>
                    <div className="rlt-original-meta"><AuthorMeta meta={author} /></div>
                  </div>
                </div>
              </div>
              <div className="rlt-original-body">
                <MarkdownBody text={post.body} className="rlt-thread-prose" />
                <ForumMedia url={post.media_url} type={post.media_type} />
                <div className="rlt-reader-actions">
                  <ReactionPicker reactions={post.reactions} legacyLikes={engagement.likes} currentUserId={user?.id}
                    isAuthenticated={isAuthenticated} onReact={onReact} isPending={reactMutation.isPending} reactionProfiles={reactionProfiles} />
                  {isOwner && onEditPost && (
                    <button type="button" onClick={() => { onClose(); onEditPost(post); }}
                      className="rlt-original-edit" title="Edit this post" aria-label="Edit this post">
                      <Pencil size={16} /><span>Edit</span>
                    </button>
                  )}
                  <div className="rlt-reader-report" ref={reportRef}>
                    <button type="button" onClick={() => setReportOpen(!reportOpen)}
                      title="Report this post" aria-label="Report post" aria-expanded={reportOpen}>
                      <Flag size={16} />
                    </button>
                    {reportOpen && (
                      <div className="rlt-report-reasons" role="group" aria-label="Report reason">
                        <strong>Report as</strong>
                        {["Spam", "Harassment", "Off-topic", "Other"].map(reason => (
                          <button key={reason} type="button" onClick={() => {
                            setReportOpen(false);
                            reportRef.current?.querySelector("button")?.focus();
                            base44.functions.invoke("forumAction", { action: "report", postId: post.id, reason })
                              .then(() => {
                                queryClient.invalidateQueries({ queryKey: ["forumPosts"] });
                                toast({ title: "Report submitted", description: `Reason: ${reason}` });
                              })
                              .catch(err => toast(err?.status === 401
                                ? { title: "Sign in to report", description: "Reporting a post needs an account." }
                                : { title: "Report failed", description: "Please try again." }));
                          }}>{reason}</button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </article>

            <section ref={comments} className="rlt-reader-discussion" tabIndex={-1} aria-label="Replies">
              <div className="rlt-reader-divider">
                <h3>{replyCount} {replyCount === 1 ? "Reply" : "Replies"}</h3>
                {replyCount > 1 && (
                  <div role="group" aria-label="Reply order">
                    {[false, true].map(recent => (
                      <button key={String(recent)} type="button" aria-pressed={newest === recent}
                        onClick={() => { if (newest !== recent) { selectionChanged(); setNewest(recent); } }}>
                        {recent ? "Newest" : "Threaded"}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {replies.length ? (
                <ReplyTree replies={replies} {...replyApi} jumpReplyId={jumpReplyId}
                  isSubmitting={isSubmitting || uploading} newest={newest} authorId={post.user_id}
                  onFocusComposer={focusComposer} authorPostCounts={authorPostCounts} authorReplyCounts={authorReplyCounts} />
              ) : (
                <div className="rlt-reader-empty">
                  <CornerDownRight size={19} /> Be the first to reply.
                </div>
              )}
            </section>
          </div>
        </div>

        <div className="rlt-reader-footer">
          {!isAuthenticated ? (
            <div className="rlt-reader-signin">
              <span>Join the discussion</span>
              <Link to={`/login?next=${encodeURIComponent("/forum?thread=" + encodeURIComponent(post.id))}`}>
                Sign in to reply <ArrowUpRight size={17} />
              </Link>
            </div>
          ) : (
            <ReplyComposer docked inputId="thread-reply" onUploadingChange={setUploading}
              target={target || post} draft={target ? activeReplyDraft : replyDraft}
              people={replyApi?.people} onReply={onReply} onUpdateReply={onUpdateReply}
              appReady={appReady} isSubmitting={isSubmitting}
              onCancel={target ? () => { replyApi.onToggleReply(target.id); focusComposer(); } : undefined} />
          )}
        </div>
      </motion.div>
    </>
  );
});

export default ThreadDetailModal;
