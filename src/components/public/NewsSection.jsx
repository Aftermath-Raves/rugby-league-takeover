import React, { useMemo, useRef, useState } from "react";
import { format, parseISO, isValid } from "date-fns";
import { ArrowRight, Search, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import SectionHeader from "./SectionHeader";
import PublicDetailSheet from "./PublicDetailSheet";
import FeaturedNewsCard from "./FeaturedNewsCard";
import { scrollToAnchor } from "@/lib/scroll-to-anchor";
import { plainExcerpt } from "@/lib/markdown";
import "./editorial.css";

const STADIUM_SWIM_BOOKING_URL = "https://www.circalasvegas.com/event/EVE53555600120270225/rugby-league-takeover/";
const isStadiumSwimArticle = (article) => /stadium\s*swim/i.test(article?.title || "");

function storyInfo(article) {
  // parseISO keeps date-only values on the published day in Las Vegas.
  const published = parseISO(String(article.published_date || ""));
  const date = isValid(published) ? format(published, "dd MMM yyyy") : undefined;
  const excerpt = plainExcerpt(article.body);
  const words = excerpt.split(/\s+/).length;
  const time = `${Math.max(1, Math.ceil(words / 200))} min read`;
  const searchable = [article.title, date, article.author, article.category, excerpt].join(" ").toLowerCase();
  return { article, date, time, excerpt, searchable };
}

export default function NewsSection({ articles = [], settings = {}, archive = false, linkedArticle, dismissLink }) {
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const search = useRef(null);
  const navigate = useNavigate();
  const stories = useMemo(() => articles.map(storyInfo), [articles]);
  const active = selected || linkedArticle;
  const details = active && storyInfo(active);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = stories.filter(({ searchable }) => terms.every((term) => searchable.includes(term)));
  const [lead, ...others] = matches;
  const isStadiumSwim = isStadiumSwimArticle(active);

  const handleCtaClick = () => {
    if (isStadiumSwim) {
      window.open(STADIUM_SWIM_BOOKING_URL, "_blank", "noopener,noreferrer");
    } else if (archive) {
      // The travel form lives on Home, outside the standalone news route.
      navigate("/#travel");
    } else {
      scrollToAnchor("#travel");
    }
  };

  const resetSearch = () => {
    setQuery("");
    search.current?.focus();
  };

  return (
    <section
      id="news"
      aria-label="News"
      className={archive ? "relative pb-20" : "relative border-t border-border bg-background/85 px-4 py-14 md:px-8 md:py-20"}
    >
      <div className="mx-auto max-w-7xl">
        {archive ? (
          <div className="rlt-read-panel rlt-news-search mb-5 flex flex-wrap items-center justify-between gap-3 p-3">
            <div role="search" className="rlt-read-search min-w-0 flex-[1_1_12rem] md:max-w-lg">
              <Search aria-hidden="true" />
              <input
                ref={search}
                type="search"
                placeholder="Search stories"
                aria-label="Search stories by title, author, date or text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && <button type="button" aria-label="Clear search" onClick={resetSearch}><X size={18} /></button>}
            </div>
            <span role="status" className="rlt-result-count">
              {matches.length} {matches.length === 1 ? "story" : "stories"}
            </span>
          </div>
        ) : (
          <SectionHeader eyebrow={settings.news_eyebrow || "Latest news"} title={settings.news_title || "From the Strip"}>
            {settings.news_description || "Updates, announcements and supporter stories from Rugby League Las Vegas."}
          </SectionHeader>
        )}

        {!lead ? (
          <div className="rlt-read-panel px-5 py-12 text-center">
            <p>{articles.length ? "No stories match your search." : "No articles published yet. Check back soon!"}</p>
            {articles.length > 0 && <button className="rlt-read-link mt-4" type="button" onClick={resetSearch}>Show all stories</button>}
          </div>
        ) : (
          <>
            <FeaturedNewsCard
              key={lead.article.id || lead.article.title}
              article={lead.article}
              onClick={setSelected}
              date={lead.date}
              time={lead.time}
            />
            <div className={`rlt-story-grid grid gap-5 sm:grid-cols-2 ${others.length <= 2 ? "" : "lg:grid-cols-3"}`}>
              {others.map(({ article, date, time, excerpt }) => (
                <FeaturedNewsCard
                  key={article.id || article.title}
                  compact
                  article={article}
                  onClick={setSelected}
                  excerpt={excerpt}
                  date={date}
                  time={time}
                />
              ))}
            </div>
          </>
        )}

        {!archive && (
          <div className="mt-6 flex justify-end">
            <Link to="/news" className="rlt-read-link">All news <ArrowRight size={16} /></Link>
          </div>
        )}
      </div>

      <PublicDetailSheet
        isOpen={!!active}
        onClose={() => {
          setSelected(null);
          if (linkedArticle) dismissLink?.();
        }}
        title={active?.title}
        category={active?.category || "News"}
        date={details?.date}
        author={active?.author || "RLT Staff"}
        image={active?.image_url}
        body={active?.body}
        readingTime={details?.time}
        shareUrl={active?.id ? `/news?story=${encodeURIComponent(active.id)}` : "/news"}
        ctaLabel={isStadiumSwim ? "Book now" : "Register Vegas travel interest"}
        onCtaClick={handleCtaClick}
      />
    </section>
  );
}
