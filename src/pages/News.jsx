import React, { lazy, Suspense, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import BackgroundVideo, { DEFAULT_BACKGROUND_VIDEO_SOURCES } from "@/components/public/BackgroundVideo";
import "@/components/public/editorial.css";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { getRecentNews, saveRecentNews } from "@/lib/recent-news";
import PullToRefresh from "@/components/PullToRefresh";

const NewsSection = lazy(() => import("@/components/public/NewsSection"));

const fallbackNews = [
  {
    title: "Rugby League Takeover lands in Las Vegas",
    body: "The supporter invasion is building. Rugby League fans from across Australia and around the world are preparing for another unforgettable Vegas week.",
    image_url: "https://images.unsplash.com/photo-1605833556294-ea5c7a74f57d?auto=format&fit=crop&w=1200&q=80",
    published_date: "2026-03-01",
    author: "RLT Vegas",
    is_published: true,
  },
  {
    title: "Travel packages coming soon",
    body: "Air, accommodation, events and supporter extras are being prepared. Register your interest to be first to hear when packages drop.",
    image_url: "https://images.unsplash.com/photo-1581351721010-8cf859cb14a4?auto=format&fit=crop&w=1200&q=80",
    published_date: "2026-02-15",
    author: "RLT Vegas",
    is_published: true,
  },
  {
    title: "Vegas event plans taking shape",
    body: "From supporter meetups to poolside celebrations, more details will be revealed as the annual takeover approaches.",
    image_url: "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=1200&q=80",
    published_date: "2026-02-01",
    author: "RLT Vegas",
    is_published: true,
  },
];

function NewsSkeleton() {
  return (
    <div role="status" className="space-y-4 pb-14">
      <span className="sr-only">Loading news…</span>
      <div className="rlt-read-panel h-20 animate-pulse" />
      <div className="rlt-read-panel h-80 animate-pulse" />
    </div>
  );
}

export default function News() {
  const [params, setParams] = useSearchParams();
  const storyId = params.get("story");
  const dismissLink = () => {
    const clean = new URLSearchParams(params);
    clean.delete("story");
    setParams(clean, { replace: true });
  };

  const { data: settings = [] } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    enabled: appParams.hasBase44Config,
  });
  const sources = settings[0]?.background_video_urls;
  // Home requests a shorter list. A distinct key keeps that cache from
  // silently limiting the archive to just the first 20 stories.
  const { data: articles, isLoading, isError, refetch } = useQuery({
    queryKey: ["news", "archive"],
    queryFn: async () => {
      const fetched = await base44.entities.NewsArticle.filter({ is_published: true }, "-published_date", 50);
      saveRecentNews(fetched);
      return fetched;
    },
    enabled: appParams.hasBase44Config,
  });

  const visibleArticles = useMemo(() => {
    const saved = articles ? [] : getRecentNews();
    const source = articles ?? (saved.length ? saved : fallbackNews);
    return source.filter((article) => article.is_published !== false);
  }, [articles]);
  const match = storyId && visibleArticles.find((article) => String(article.id) === storyId);
  // A previously shared link can outlive the first 50 articles. Only fetch a
  // published match and never reveal a draft even in an administrator session.
  const { data: older, isLoading: resolving } = useQuery({
    queryKey: ["news", "story", storyId],
    queryFn: async () => {
      const rows = await base44.entities.NewsArticle.filter({ id: storyId, is_published: true }, "-published_date", 1);
      return rows[0]?.is_published === true ? rows[0] : null;
    },
    enabled: Boolean(storyId && storyId.length <= 120 && !match && !isLoading && appParams.hasBase44Config),
    retry: false,
    meta: { silent: true },
  });
  const linkedArticle = match || older;

  return (
    <PullToRefresh queryKeys={[["news"]]}>
      <main className="rlt-reading-page relative min-h-screen overflow-clip bg-background px-4 pt-[calc(6.5rem+env(safe-area-inset-top,0px))] text-foreground md:px-8">
        <BackgroundVideo sources={sources?.length ? sources : DEFAULT_BACKGROUND_VIDEO_SOURCES} />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-background/80 to-background/30" />
        <div className="relative z-10 mx-auto max-w-7xl">
          <header className="rlt-masthead">
            <p>Rugby League Takeover</p>
            <h1>Latest <span>news</span></h1>
            <p>Official announcements and supporter stories from Las Vegas.</p>
          </header>
          {isError && (
            <p role="status" className="rlt-read-panel mb-4 flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              Updates unavailable. These stories may be out of date.
              <button type="button" className="rlt-read-link" onClick={() => refetch()}>Try again</button>
            </p>
          )}
          {storyId && !isLoading && !resolving && !linkedArticle && (
            <p role="status" className="rlt-read-panel mb-4 flex items-center justify-between gap-3 p-4 text-sm">
              That story is unavailable.
              <button className="rlt-read-link" type="button" onClick={dismissLink}>Dismiss</button>
            </p>
          )}
          {isLoading ? <NewsSkeleton /> : (
            <Suspense fallback={<NewsSkeleton />}>
              <NewsSection articles={visibleArticles} archive linkedArticle={linkedArticle} dismissLink={dismissLink} />
            </Suspense>
          )}
        </div>
      </main>
    </PullToRefresh>
  );
}
