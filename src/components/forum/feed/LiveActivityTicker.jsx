import React, { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Activity, ChevronRight, Pause, Play, X } from "lucide-react";
import { selectionChanged } from "@/lib/native/haptics";
import { getCategoryMeta, parseForumDate, timeAgo } from "./forumHelpers";
import "./composer.css";

export default function LiveActivityTicker({ threads, onOpenThread }) {
  const [dismissed, setDismissed] = useState(false);
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [inside, setInside] = useState(false);
  const [reading, setReading] = useState(false);

  // Rotate recent posts and replies by their actual timestamps, even when
  // their parent posts are older or pinned to the top of the feed.
  const activities = useMemo(() => {
    const entries = [];
    const add = (post, thread) => {
      entries.push({ post, thread, time: parseForumDate(post.created_date)?.getTime() || 0 });
      post.replies?.forEach(reply => add(reply, thread));
    };
    threads.forEach(thread => add(thread, thread));
    return entries.sort((a, b) => b.time - a.time).slice(0, 20);
  }, [threads]);

  const count = activities.length;
  const auto = count > 1 && !dismissed && !paused && !reduced;
  useEffect(() => {
    if (!auto || inside || reading) return;
    const handle = setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % count);
    }, 7500);
    return () => clearInterval(handle);
  }, [auto, inside, reading, count]);

  if (dismissed || !count) return null;
  const { post, thread } = activities[index % count];
  const byline = (post.author_name || "A fan") + (post === thread ? " posted" : " replied");
  const title = thread.title || getCategoryMeta(thread.category).label;
  const contents = (
    <span className="press-recent-slide" key={post.id}>
      <span><Activity size={13} /> Recent <time>{timeAgo(post.created_date)}</time></span>
      <strong>{byline}</strong>
      <span>{title}</span>
    </span>
  );
  return (
    <section className="press-recent" aria-label="Recent forum activity"
      onMouseEnter={() => setInside(true)} onMouseLeave={() => setInside(false)}
      onFocus={event => setReading(event.target.matches(":focus-visible"))}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setReading(false); }}>
      {onOpenThread ? (
        <button className="press-recent-story" type="button" onClick={() => { selectionChanged(); onOpenThread(thread); }}>
          {contents}
        </button>
      ) : (
        <a className="press-recent-story" href={`/forum?thread=${encodeURIComponent(thread.id)}`}>{contents}</a>
      )}
      <div>
        {count > 1 && !reduced && (
          <button type="button" aria-label={paused ? "Play recent activity" : "Pause recent activity"}
            onClick={() => { selectionChanged(); setPaused(!paused); }}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
        {count > 1 && (
          <button type="button" aria-label="Next activity" onClick={() => { selectionChanged(); setIndex(i => (i + 1) % count); }}>
            <ChevronRight size={18} />
          </button>
        )}
        <button type="button" aria-label="Hide recent activity" onClick={() => setDismissed(true)}>
          <X size={16} />
        </button>
      </div>
    </section>
  );
}
