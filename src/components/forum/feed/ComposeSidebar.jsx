import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, Check, CheckCheck, CircleAlert, Eye, Globe2, LoaderCircle,
  MessageSquare, MessageCircle, PenLine, Send, Users, BarChart3,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FORUM_CATEGORIES } from "@/lib/public-forms";
import { appParams } from "@/lib/app-params";
import { lightImpact, selectionChanged } from "@/lib/native/haptics";
import { MarkdownBody } from "@/lib/markdown";
import MentionTextarea from "@/components/forum/MentionTextarea";
import MediaAttach from "@/components/forum/MediaAttach";
import ForumMedia from "@/components/forum/ForumMedia";
import UserAvatar from "./UserAvatar";
import TopContributors from "./TopContributors";
import OnlineUsersWidget from "./OnlineUsersWidget";
import RecentActivityFeed from "./RecentActivityFeed";
import CollapsibleGuidelines from "./CollapsibleGuidelines";
import { getCategoryMeta, getEngagement } from "./forumHelpers";
import { countReplies } from "./discovery";
import "./composer.css";

const TITLE_LIMIT = 120;
const MESSAGE_LIMIT = 2000;

// Forum owns persistence. Verify its write before promising a saved draft,
// including on devices with full or disabled private storage.
function DraftStatus({ draft, storageKey }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      let saved = false;
      try { saved = localStorage.getItem(storageKey) === JSON.stringify(draft); } catch { /* unavailable */ }
      setResult({ draft, saved });
    }, 400);
    return () => clearTimeout(timer);
  }, [draft, storageKey]);

  if (result?.draft !== draft) return <span>Saving draft…</span>;
  return result.saved
    ? <span className="press-save"><CheckCheck size={15} /> Saved on this device</span>
    : <span className="press-warning"><CircleAlert size={15} /> Draft not saved</span>;
}

// Original line engraving for the sideline, kept clear of the title.
function KickoffArt() {
  return (
    <svg aria-hidden="true" className="press-art" viewBox="0 0 150 94" fill="none">
      <g stroke="currentColor">
        <path d="M8 83 98 54h52M44 94 113 54m-39 40 52-40m-15 40 29-40M57 67h93m-124 10h124M8 86h142" opacity=".24" />
        <path d="M92 56V6m34 50V6m0 25H92" strokeWidth="2.3" opacity=".8" />
        <path d="M88 56h8m26 0h8" strokeWidth="5" stroke="#fa583c" />
        <g transform="rotate(-35 68 46)">
          <ellipse cx="68" cy="46" rx="28" ry="15" fill="#10203a" strokeWidth="1.8" />
          <path d="M40 46q27-13 56 0-27-1-56 0Zm0 0q26 25 56 0" />
          <path d="M61 36v6m4-6v6m4-6v6m4-6v6m4-6v6" strokeWidth="1.7" />
          <path d="M9 40h27M1 46h32M16 52h18" stroke="#ff7259" strokeWidth="1.5" />
        </g>
        <path d="M49 9v15m-7-8h14m80 16v11m-5-6h10" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

function JoinDiscussion({ mobile }) {
  return (
    <div className={`press-join${mobile ? " press-mobile" : ""}`}>
      <div className="press-join-copy">
        <KickoffArt />
        {!mobile && <h2>Start a discussion</h2>}
        <p>Ask other fans about the trip, share a tip or organise a meetup.</p>
      </div>
      <Link className="press-send" to="/login?next=%2Fforum%3Fcompose%3D1" onClick={lightImpact}>
        <MessageSquare size={17} /> Sign in to post <ArrowUpRight size={17} />
      </Link>
    </div>
  );
}

function TopicSelect({ value, onChange, disabled, id }) {
  return (
    <Select value={value} onValueChange={next => { selectionChanged(); onChange(next); }} disabled={disabled}>
      <SelectTrigger id={id} className="press-topic" aria-label="Discussion category">
        <SelectValue placeholder="Choose a topic" />
      </SelectTrigger>
      <SelectContent className="press-topic-menu" sideOffset={5}>
        {FORUM_CATEGORIES.map(key => {
          const { label, icon: Icon, hue } = getCategoryMeta(key);
          return (
            <SelectItem key={key} value={key}>
              <span className="press-topic-item"><Icon size={16} style={{ color: `hsl(${hue} 95% 75%)` }} /> {label}</span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

function Editor({ draft, setDraft, user, profile, onSubmit, isPending, editTarget, onCancelEdit,
  people, mobile, draftStorageKey = "rlt_forum_draft", submittedForReview }) {
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const title = draft.title || "";
  const body = draft.body || "";
  const media = draft.media_url || "";
  const category = draft.category || "General";
  const author = user?.full_name || user?.email || "Member";
  const hasText = !!(title || body);
  const linkedMedia = media.trim();
  let invalidMedia = false;
  if (linkedMedia) {
    try { invalidMedia = linkedMedia.length > 600 || new URL(linkedMedia).protocol !== "https:"; }
    catch { invalidMedia = true; }
  }
  const tooLong = title.length > TITLE_LIMIT || body.length > MESSAGE_LIMIT;
  const complete = !!(title.trim() && body.trim() && !tooLong && !invalidMedia);
  const enabled = complete && appParams.hasBase44Config && !isPending && !uploading;
  const reviewing = preview && complete && !uploading;
  const prefix = mobile ? "mobile-compose-" : "forum-compose-";
  const team = profile?.team || (user?.show_team_on_forum && user.favourite_team);
  // Media may resolve after a title change. Merge one field into the latest draft.
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }));

  const submit = event => {
    event.preventDefault();
    if (!enabled) return;
    lightImpact();
    setPreview(false);
    onSubmit(event);
  };
  const shortcut = event => {
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.key !== "Enter") return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      if (enabled) event.currentTarget.requestSubmit();
    } else if (event.target.id === prefix + "title") {
      event.preventDefault();
      document.getElementById(prefix + "body")?.focus();
    }
  };
  const titleProps = {
    required: true,
    enterKeyHint: "next",
    autoComplete: "off",
    placeholder: "What’s your topic?",
    value: title,
    onChange: event => update("title", event.target.value),
    "aria-invalid": title.length > TITLE_LIMIT,
    "aria-describedby": prefix + "title-count",
  };

  return (
    <form className={`press-form${mobile ? " press-mobile" : ""}`} onSubmit={submit} onKeyDown={shortcut}>
      {!mobile && <h2><PenLine size={19} /> {editTarget ? "Edit Discussion" : "Start a Discussion"}</h2>}
      <header className="press-byline">
        <UserAvatar name={author} size="md" src={user?.avatar_url} />
        <div>
          <strong>{author}</strong>
          <span>
            {team ? <>{profile?.teamLogo && <img src={profile.teamLogo} alt="" />}{team}</>
              : <><Globe2 size={13} /> Public discussion</>}
          </span>
        </div>
        {complete && !uploading && (
          <button className="press-view" type="button" disabled={isPending}
            aria-pressed={reviewing} onClick={() => { selectionChanged(); setPreview(!reviewing); }}>
            {reviewing ? <><PenLine size={16} /> Write</> : <><Eye size={16} /> Preview</>}
          </button>
        )}
      </header>
      {submittedForReview && !hasText && !editTarget && <p className="press-save" role="status"><Check size={16} /> Discussion submitted</p>}
      {reviewing && (
        <article className="press-proof" aria-label="Post preview">
          <span>{getCategoryMeta(category).label}</span>
          <h3>{title.trim()}</h3>
          <MarkdownBody text={body.trim()} />
          {linkedMedia && <ForumMedia url={linkedMedia} />}
        </article>
      )}
      <fieldset disabled={isPending} hidden={reviewing}>
        <TopicSelect id={prefix + "category"} value={category} disabled={isPending} onChange={value => update("category", value)} />
        <div className="press-pad">
          <label className="sr-only" htmlFor={prefix + "title"}>Topic title</label>
          {mobile ? <input id="mobile-compose-title" {...titleProps} /> : <input id="forum-compose-title" {...titleProps} />}
          <span id={prefix + "title-count"} className={title.length >= 100 ? "press-counter" : "sr-only"}
            data-over={title.length > TITLE_LIMIT}>{title.length} / {TITLE_LIMIT}</span>
          <label className="sr-only" htmlFor={prefix + "body"}>Discussion message</label>
          <MentionTextarea id={prefix + "body"} required formatting people={people}
            aria-describedby={prefix + "body-count"} aria-invalid={body.length > MESSAGE_LIMIT}
            placeholder="Ask a question or share a tip…" value={body} onChange={value => update("body", value)} />
          <div className="press-limits">
            <span role="status">{hasText && !editTarget && <DraftStatus draft={draft} storageKey={draftStorageKey} />}</span>
            <span id={prefix + "body-count"} className="press-counter" data-over={body.length > MESSAGE_LIMIT}>
              {body.length} / {MESSAGE_LIMIT}
            </span>
          </div>
        </div>
        <MediaAttach composer value={media} onChange={url => update("media_url", url)} onUploadingChange={setUploading} />
        {invalidMedia && <p role="alert" className="press-warning">Use an HTTPS link up to 600 characters.</p>}
        {tooLong && <p role="alert" className="press-warning">Shorten the highlighted text before posting.</p>}
      </fieldset>
      <footer className="press-actions">
        {!appParams.hasBase44Config && <p className="press-warning">Posting is currently unavailable.</p>}
        <div>
          {editTarget && onCancelEdit && <button type="button" className="press-cancel" disabled={isPending} onClick={onCancelEdit}>Cancel edit</button>}
          <button type="submit" disabled={!enabled} className="press-send" aria-keyshortcuts="Control+Enter Meta+Enter"
            title={enabled ? "Submit with Ctrl or ⌘ + Enter" : undefined}>
            {isPending || uploading ? <LoaderCircle className="motion-safe:animate-spin" size={17} /> : <Send size={17} />}
            {uploading ? "Uploading…" : isPending ? (editTarget ? "Saving…" : "Posting…") : (editTarget ? "Save changes" : "Post to community")}
          </button>
        </div>
        <p>Posts are public. Keep personal details private.</p>
      </footer>
    </form>
  );
}

export function DiscussionForm(props) {
  if (!props.isAuthenticated) return <JoinDiscussion mobile={props.mobile} />;
  return <Editor key={props.editTarget?.id || "new"} {...props} />;
}

export default function ComposeSidebar({ allThreads, extras, resolveAvatar, ...props }) {
  return (
    <aside className="community-sidebar space-y-4">
      <div id="forum-compose-card" className="press-box scroll-mt-24">
        <DiscussionForm {...props} />
      </div>

      {extras}
      <TopContributors allThreads={allThreads} resolveAvatar={resolveAvatar} />
      <OnlineUsersWidget threads={allThreads} resolveAvatar={resolveAvatar} />
      <RecentActivityFeed allThreads={allThreads} />

      <section className="press-stats">
        <h2 className="community-kicker">Forum stats</h2>
        <dl>
          {[
            { icon: MessageSquare, label: "Threads", value: allThreads.length },
            { icon: MessageCircle, label: "Replies", value: allThreads.reduce((s, t) => s + countReplies(t), 0) },
            { icon: Users, label: "Contributors", value: new Set(allThreads.map(t => t.author_name)).size },
            { icon: BarChart3, label: "Views", value: allThreads.reduce((s, t) => s + getEngagement(t).views, 0) },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label}>
              <dt><Icon size={14} /> {label}</dt>
              <dd>{value.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      </section>
      <a href="https://www.facebook.com/groups/663237792349090" target="_blank" rel="noreferrer" className="press-facebook">
        <span>NRL Las Vegas <small>Join the Facebook group</small></span><ArrowUpRight size={18} />
      </a>
      <CollapsibleGuidelines />
    </aside>
  );
}
