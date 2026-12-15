import React, { useEffect, useId, useMemo, useRef, useState, memo } from "react";
import { ChevronDown, LoaderCircle, Minus, Paperclip, Quote, Reply, Send, Trash2, X } from "lucide-react";
import MentionTextarea from "./MentionTextarea";
import MediaAttach from "./MediaAttach";
import ForumMedia from "./ForumMedia";
import { MarkdownBody } from "@/lib/markdown";
import { parseForumDate } from "@/lib/forum-dates";
import { selectionChanged } from "@/lib/native/haptics";
import { SupporterDetails } from "./feed/AuthorMeta";
import UserProfileHoverCard from "./feed/UserProfileHoverCard";
import MemberBadge from "./feed/MemberBadge";
import UserAvatar from "./feed/UserAvatar";
import { countReplies } from "./feed/discovery";
import "./thread-view.css";

const emptyReply = { body: "", media_url: "" };
const BODY_LIMIT = 2000;

// The server stores at most 2,000 characters. Keep any existing draft intact
// and let the author shorten it if a quoted passage takes it over that limit.
function withQuote(body, draft = emptyReply) {
  const excerpt = body.length > 480 ? body.slice(0, 480).trimEnd() + "…" : body;
  const quote = excerpt.split("\n").map(line => "> " + line).join("\n");
  return quote + "\n\n" + (draft?.body || "");
}

export function ReplyComposer({
  target, draft = emptyReply, people, onReply, onUpdateReply, onCancel,
  isSubmitting, appReady = true, docked = false, inputId, onUploadingChange,
}) {
  const generatedId = useId();
  const id = inputId || generatedId;
  const form = useRef(null);
  const [attachTo, setAttachTo] = useState(null);
  const attachments = attachTo === target.id;
  const [uploading, setUploading] = useState(false);
  const showMedia = attachments || Boolean(draft.media_url);
  const body = draft.body || "";
  const left = BODY_LIMIT - body.length;
  const locked = isSubmitting || uploading;
  const disabled = !appReady || locked || !body.trim() || left < 0;

  const targeted = Boolean(onCancel);
  useEffect(() => {
    // A second tree may still be mounted in the feed under the open thread.
    if (!targeted || (!docked && document.querySelector(".rlt-reader"))) return;
    const field = form.current?.querySelector("textarea");
    if (!field) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
    if (!docked) field.scrollIntoView({ block: "nearest" });
  }, [target.id, docked, targeted]);

  const handleKey = event => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (!disabled) form.current?.requestSubmit();
    }
    if (event.key === "Escape" && !locked && ((attachments && !draft.media_url) || onCancel)) {
      event.preventDefault();
      if (attachments && !draft.media_url) setAttachTo(null);
      else onCancel?.();
    }
  };

  return (
    <form ref={form} className="rlt-answer" aria-busy={locked}
      onKeyDown={handleKey}
      onSubmit={event => {
        event.preventDefault();
        if (!disabled) onReply(target, event);
      }}>
      {onCancel && (
        <div className="rlt-answer-context">
          <Reply size={15} />
          <span>Replying to <strong>{target.author_name || "a fan"}</strong></span>
          <button type="button" onClick={onCancel} disabled={locked} aria-label="Cancel reply">
            <X size={17} />
          </button>
        </div>
      )}
      {showMedia && (
        <div className="rlt-answer-media">
          <MediaAttach key={target.id} value={draft.media_url}
            onUploadingChange={value => { setUploading(value); onUploadingChange?.(value); }}
            onChange={media_url => {
              onUpdateReply(target.id, { media_url });
              if (!media_url) setAttachTo(null);
            }} />
        </div>
      )}
      <div className="rlt-answer-bar">
        <button className="rlt-answer-attach" type="button" aria-label="Attach media"
          aria-expanded={showMedia} disabled={locked || Boolean(draft.media_url)}
          onClick={() => { selectionChanged(); setAttachTo(attachments ? null : target.id); }}>
          <Paperclip size={19} />
        </button>
        <div className="rlt-answer-field">
          <label className="sr-only" htmlFor={id}>Write a reply</label>
          <MentionTextarea required id={id} people={people} rows={1} readOnly={isSubmitting}
            value={body} placeholder="Write a reply…" aria-invalid={left < 0}
            autoComplete="off" aria-describedby={id + "-hint"}
            onChange={value => onUpdateReply(target.id, { body: value })} />
        </div>
        <button className="rlt-answer-send" type="submit" disabled={disabled}
          title="Post reply (Ctrl or ⌘ + Enter)" aria-label={isSubmitting ? "Sending reply" : "Post reply"}
          aria-keyshortcuts="Control+Enter Meta+Enter">
          {isSubmitting ? <LoaderCircle className="motion-safe:animate-spin" size={18} /> : <Send size={18} />}
          <span>{isSubmitting ? "Sending…" : "Reply"}</span>
        </button>
      </div>
      <div className="rlt-answer-hint" id={id + "-hint"} aria-live="polite" data-limit={left < 0}>
        {uploading ? "Uploading attachment…" : isSubmitting ? "Sending reply…" :
          left < 0 ? `Shorten your reply by ${-left} ${left === -1 ? "character" : "characters"}` :
            left <= 160 ? `${left} ${left === 1 ? "character" : "characters"} left` : <span>Use @ to mention a fan</span>}
      </div>
    </form>
  );
}

// Newest first is a flat timeline, so a reply made today deep inside an old
// conversation is actually first. Keep a reference to its immediate parent.
function recentReplies(replies) {
  const rows = [];
  const visit = (list, parent) => {
    for (const reply of list) {
      rows.push({ reply, parent, date: parseForumDate(reply.created_date)?.getTime() || 0 });
      if (reply.replies) visit(reply.replies, reply);
    }
  };
  visit(replies, null);
  return rows.sort((a, b) => b.date - a.date);
}

const ReplyTree = memo(function ReplyTree({
  replies = [], depth = 0, parentReply, newest = false, authorId, jumpReplyId,
  isAuthenticated, user, isModerator, isSubmitting, activeReplyId, activeReplyDraft,
  onToggleReply, onUpdateReply, onReply, onDelete, timeAgo, people = [],
  resolveAvatar, resolveMeta, getReplyDraft, onFocusComposer, authorPostCounts, authorReplyCounts,
}) {
  const [collapsed, setCollapsed] = useState(new Set());
  const rows = useMemo(() => newest
    ? recentReplies(replies)
    : replies.map(reply => ({ reply, parent: parentReply })), [newest, replies, parentReply]);

  const toggleBranch = id => {
    selectionChanged();
    setCollapsed(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!rows.length) return null;
  return (
    <ol className="rlt-replies" data-nested={depth > 0} data-deep={depth > 2}>
      {rows.map(({ reply, parent }) => {
        const open = activeReplyId === reply.id;
        const draft = open ? (activeReplyDraft || emptyReply) : emptyReply;
        const canDelete = isAuthenticated && ((user?.id && String(reply.user_id) === String(user.id)) || isModerator);
        const byAuthor = authorId && String(authorId) === String(reply.user_id);
        const children = !newest && reply.replies?.length > 0;
        const folded = depth >= 2 ? !collapsed.has(reply.id) : collapsed.has(reply.id);
        const hiddenCount = folded && children ? countReplies(reply) : 0;
        const date = parseForumDate(reply.created_date);
        const profile = resolveMeta?.(reply.user_id);
        const avatar = (
          <UserAvatar name={reply.author_name || "Member"} size="md"
            src={resolveAvatar ? resolveAvatar(reply.user_id, reply.author_avatar) : reply.author_avatar} />
        );
        const replyTo = (quote = false) => {
          if (!isAuthenticated) { onToggleReply(reply.id); return; }
          if (!open) onToggleReply(reply.id);
          if (quote) {
            const current = getReplyDraft?.(reply.id) || draft;
            onUpdateReply(reply.id, { body: withQuote(reply.body, current) });
          }
          if (onFocusComposer) onFocusComposer();
          else if (open && !quote) onToggleReply(reply.id);
        };

        return (
          <li key={reply.id} className="rlt-response" data-composing={open}
            data-jump-reply={newest && reply.id === jumpReplyId} tabIndex={newest && reply.id === jumpReplyId ? -1 : undefined}>
            <article>
              <div className="rlt-response-byline">
                {authorPostCounts ? (
                  <UserProfileHoverCard name={reply.author_name} meta={profile}
                    authorPostCounts={authorPostCounts} authorReplyCounts={authorReplyCounts}>
                    {avatar}
                  </UserProfileHoverCard>
                ) : avatar}
                <div className="rlt-response-id">
                  <div className="rlt-response-name">
                    <strong>{reply.author_name || "Member"}</strong>
                    {byAuthor && <span className="rlt-response-op">Author</span>}
                    <time title={date?.toLocaleString("en-AU")}>{timeAgo?.(reply.created_date)}</time>
                  </div>
                  <div className="rlt-response-meta">
                    <MemberBadge meta={profile} size="xs" />
                    <SupporterDetails meta={profile} />
                  </div>
                </div>
              </div>
              <div className="rlt-response-copy">
                {parent && (newest || depth > 2) && (
                  <span className="rlt-response-parent">
                    <Reply size={13} /> To {parent.author_name || "a fan"}
                  </span>
                )}
                <MarkdownBody text={reply.body} className="rlt-thread-prose" />
                <ForumMedia url={reply.media_url} type={reply.media_type} />
                <div className="rlt-response-actions">
                  <button type="button" onClick={() => replyTo()} disabled={isSubmitting}>
                    <Reply size={15} /> Reply
                  </button>
                  {Boolean(reply.body) && (
                    <button type="button" onClick={() => replyTo(true)} title="Quote this reply" disabled={isSubmitting}>
                      <Quote size={14} /> Quote
                    </button>
                  )}
                  {children && (
                    <button type="button" className="rlt-branch" aria-expanded={!folded}
                      onClick={() => toggleBranch(reply.id)}>
                      {folded ? <ChevronDown size={14} /> : <Minus size={14} />}
                      {folded ? `${hiddenCount} ${hiddenCount === 1 ? "reply" : "replies"}` : "Hide replies"}
                    </button>
                  )}
                  {canDelete && (
                    <button type="button" className="rlt-response-delete" disabled={isSubmitting} onClick={() => onDelete(reply)}
                      aria-label="Delete reply" title="Delete reply"><Trash2 size={15} /></button>
                  )}
                </div>
              </div>
              {open && isAuthenticated && (
                !onFocusComposer && <ReplyComposer target={reply} draft={draft} people={people}
                  onReply={onReply} onUpdateReply={onUpdateReply}
                  isSubmitting={isSubmitting} onCancel={() => onToggleReply(reply.id)} />
              )}
            </article>
            {children && !folded && (
              <ReplyTree
                replies={reply.replies} parentReply={reply} authorId={authorId} depth={depth + 1}
                isAuthenticated={isAuthenticated} user={user} isModerator={isModerator}
                isSubmitting={isSubmitting} activeReplyId={activeReplyId} activeReplyDraft={activeReplyDraft}
                onToggleReply={onToggleReply} onUpdateReply={onUpdateReply} onReply={onReply} onDelete={onDelete}
                timeAgo={timeAgo} people={people} resolveAvatar={resolveAvatar} resolveMeta={resolveMeta}
                getReplyDraft={getReplyDraft} onFocusComposer={onFocusComposer}
                authorPostCounts={authorPostCounts} authorReplyCounts={authorReplyCounts}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
});

export default ReplyTree;
