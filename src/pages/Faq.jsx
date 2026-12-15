import React, { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, MessageCircle, ShoppingBag, Plane, Search, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import "@/components/public/editorial.css";
import { Link } from "react-router-dom";
import { selectionChanged } from "@/lib/native/haptics";
import BackgroundVideo, { DEFAULT_BACKGROUND_VIDEO_SOURCES } from "@/components/public/BackgroundVideo";

const fallbackFaqs = [
  {
    id: "travel",
    question: "What is Rugby League Takeover Las Vegas?",
    answer: "Rugby League Takeover Las Vegas is a supporter hub for fans travelling to Las Vegas for rugby league week, with official updates, travel interest registration, event information, merch and community links.",
  },
  {
    id: "packages",
    question: "Where can I register interest for travel packages?",
    answer: "Use the travel registration form on the homepage to tell us your preferred trip details, dates, hotel style and team support. The team can then follow up with relevant package information.",
  },
  {
    id: "events",
    question: "Where do I find official event and ticket information?",
    answer: "Event listings are available on the homepage in the Events section. Where official ticket or purchase links are available, they are shown directly on each event card and detail panel.",
  },
  {
    id: "store",
    question: "How do I buy merchandise?",
    answer: "Visit the Merch Shop, add items to your cart, enter your checkout details, and complete payment securely through Stripe from the published site.",
  },
];

const shortcuts = [
  { icon: Plane, label: "Travel packages", to: "/#travel" },
  { icon: CalendarDays, label: "Events & tickets", to: "/#events" },
  { icon: ShoppingBag, label: "Merch shop", to: "/store" },
  { icon: MessageCircle, label: "Fan forum", to: "/forum" },
];

const questionKey = (faq) => String(faq.id || faq.question);

export default function Faq() {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState([]);
  const search = useRef(null);
  const { data: faqs = [], isLoading } = useQuery({
    queryKey: ["faqs"],
    queryFn: () => base44.entities.Faq.list("sort_order", 200),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });
  const { data: settingsRecords = [] } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });

  // The public FAQ page shows the "general" (website) FAQs, managed under
  // Admin → Content → FAQs. Store-only FAQs live on the merch page instead.
  const visibleFaqs = faqs.filter((faq) => faq.is_published !== false && faq.question && faq.category === "general");
  const items = visibleFaqs.length ? visibleFaqs : fallbackFaqs;
  const videoSources = settingsRecords[0]?.background_video_urls?.length
    ? settingsRecords[0].background_video_urls
    : DEFAULT_BACKGROUND_VIDEO_SOURCES;

  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = items.filter(({ question, answer }) => {
    const content = [question, answer].join(" ").toLowerCase();
    return terms.every((term) => content.includes(term));
  });
  const clearSearch = () => {
    setQuery("");
    search.current?.focus();
  };
  const allExpanded = matches.length > 0 && matches.every((item) => expanded.includes(questionKey(item)));
  const toggleResults = () => {
    selectionChanged();
    const keys = matches.map(questionKey);
    setExpanded((current) => allExpanded
      ? current.filter((key) => !keys.includes(key))
      : Array.from(new Set([...current, ...keys])));
  };

  return (
    <main className="rlt-reading-page relative min-h-dvh overflow-clip bg-background px-4 pb-20 pt-[calc(6.5rem+env(safe-area-inset-top,0px))] text-foreground md:px-8">
      <BackgroundVideo sources={videoSources} />
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-background/80 to-background/20" />

      <div className="relative z-10 mx-auto max-w-6xl">
        <header className="rlt-masthead">
          <p>Supporter FAQ</p>
          <h1>Vegas <span>questions</span></h1>
          <p>Find answers about travel, tickets, merchandise and the fan community.</p>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <section className="rlt-faq rlt-read-panel min-w-0 p-4 sm:p-7" aria-label="Frequently asked questions">
            <div role="search" className="rlt-read-search">
              <Search aria-hidden="true" />
              <input
                ref={search}
                type="search"
                placeholder="Search the FAQ"
                aria-label="Search questions and answers"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && <button type="button" aria-label="Clear search" onClick={clearSearch}><X size={18} /></button>}
            </div>
            <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
              <p role="status" className="rlt-result-count">
                {isLoading ? "Loading questions…" : `${matches.length} ${matches.length === 1 ? "question" : "questions"}`}
              </p>
              {!isLoading && matches.length > 1 && (
                <button
                  className="min-h-11 text-sm font-semibold text-accent underline-offset-4 hover:underline"
                  type="button"
                  onClick={toggleResults}
                >
                  {allExpanded ? "Collapse all" : "Expand all"}
                </button>
              )}
            </div>
            {!isLoading && matches.length === 0 && (
              <div className="py-8 text-center">
                <p className="mb-4">No answers found. Try a shorter search.</p>
                <button type="button" className="rlt-read-link" onClick={clearSearch}>Show all questions</button>
              </div>
            )}
            {!isLoading && (
              <Accordion type="multiple" value={expanded} onValueChange={(next) => { selectionChanged(); setExpanded(next); }} className="w-full">
                {matches.map((faq, index) => (
                  <AccordionItem key={questionKey(faq)} value={questionKey(faq)} className="rlt-answer">
                    <AccordionTrigger className="min-w-0 gap-3 py-5 text-left text-base font-semibold leading-snug text-foreground hover:text-accent hover:no-underline data-[state=open]:text-accent">
                      <span className="rlt-question-no" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1">{faq.question}</span>
                    </AccordionTrigger>
                    <AccordionContent className="max-w-prose whitespace-pre-wrap pb-5 text-[15px] leading-7 text-slate-200 sm:pl-11">
                      {faq.answer || "More details coming soon."}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </section>

          <nav className="rlt-shortcuts rlt-read-panel p-5" aria-label="Supporter shortcuts">
            <h2 className="rlt-byline mb-4">Quick links</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {shortcuts.map(({ icon: Icon, label, to }) => (
                <Link key={to} to={to} className="rlt-read-link">
                  <Icon className="h-4 w-4 text-primary" />
                  {label}
                  <ArrowUpRight className="ml-auto h-4 w-4" />
                </Link>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-x-4 border-t border-dashed border-border pt-2 text-sm text-muted-foreground">
              <Link className="py-3 hover:text-accent" to="/shipping">Shipping</Link>
              <Link className="py-3 hover:text-accent" to="/refunds">Refunds & exchanges</Link>
            </div>
          </nav>
        </div>
      </div>
    </main>
  );
}
