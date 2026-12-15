import React, { useState } from "react";
import { ArrowRight, Clock, Newspaper, Star } from "lucide-react";
import { plainExcerpt } from "@/lib/markdown";
import { lightImpact } from "@/lib/native/haptics";
import "./editorial.css";

// The headline is the button's accessible name. A stretched hit target keeps
// the whole card clickable without duplicating the excerpt for screen readers.
export default function FeaturedNewsCard({ article, onClick, date, time, compact = false, excerpt }) {
  const [failedImage, setFailedImage] = useState(null);
  const [portrait, setPortrait] = useState(false);
  return (
    <article className={`group rlt-story rlt-read-panel ${compact ? "grid-rows-[auto_1fr]" : "rlt-lead mb-5 lg:grid-cols-[1.13fr_1fr]"}`}>
      <div className={`rlt-story-art relative overflow-hidden ${compact ? "aspect-[16/9]" : "aspect-video lg:aspect-auto lg:min-h-80"}`}>
        {!article.image_url || article.image_url === failedImage ? (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/10 via-card to-accent/10">
            <Newspaper className="h-14 w-14 text-accent/60" />
          </div>
        ) : (
          <>
            {portrait && (
              <img className="rlt-story-bleed" alt="" aria-hidden="true" src={article.image_url} decoding="async" />
            )}
            <img
              key={article.image_url}
              src={article.image_url}
              alt=""
              loading={compact ? "lazy" : "eager"}
              decoding="async"
              onLoad={({ currentTarget }) => setPortrait(currentTarget.naturalWidth < currentTarget.naturalHeight * 1.25)}
              onError={() => setFailedImage(article.image_url)}
              className={`rlt-story-shot absolute inset-0 h-full w-full ${portrait ? "object-contain" : "object-cover"}`}
            />
          </>
        )}
      </div>
      <div className={`rlt-story-copy flex min-w-0 flex-col justify-center ${compact ? "p-5" : "p-5 md:p-9"}`}>
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-muted-foreground">
          {!compact && (
            <span className="rlt-story-stamp">
              <Star className="h-3 w-3 fill-current" /> Lead story
            </span>
          )}
          <span className="text-accent">{date || "Announcement"}</span>
          <span className="inline-flex items-center gap-1.5"><Clock size={14} />{time}</span>
          {article.category && <span>{article.category}</span>}
        </div>
        <h3 className={`font-display font-semibold uppercase text-foreground ${compact ? "text-2xl" : "text-3xl md:text-4xl xl:text-5xl"}`}>
          <button
            type="button"
            className="text-left uppercase transition-colors group-hover:text-accent"
            onClick={() => { lightImpact(); onClick(article); }}
            aria-haspopup="dialog"
          >
            {article.title}
          </button>
        </h3>
        <p className={`mb-5 mt-3 text-muted-foreground ${compact ? "line-clamp-3 text-sm leading-6" : "line-clamp-4 text-[15px] leading-7"}`}>
          {excerpt ?? plainExcerpt(article.body)}
        </p>
        <div aria-hidden="true" className={`rlt-story-action flex items-center justify-between border-t border-dashed border-border pt-4 text-sm font-bold text-foreground ${compact ? "mt-auto" : ""}`}>
          Read story
          <ArrowRight className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}
