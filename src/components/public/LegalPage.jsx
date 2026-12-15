import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowUp, List } from "lucide-react";
import BackgroundVideo, { DEFAULT_BACKGROUND_VIDEO_SOURCES } from "./BackgroundVideo";
import "./editorial.css";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { parseLegalContent } from "@/lib/legal-content";
import { selectionChanged } from "@/lib/native/haptics";

const policies = [
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/shipping", "Shipping"],
  ["/refunds", "Refunds"],
];

// Only make bare email addresses actionable. Admin-authored text stays plain.
function paragraphText(text) {
  return text.split(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi).map((part, i) =>
    i % 2 === 0 ? part : (
      <a className="text-accent underline underline-offset-4" key={i} href={`mailto:${part}`}>{part}</a>
    )
  );
}

/**
 * Admin-editable legal page (Terms / Privacy). Content comes from SiteSettings
 * (`legal_terms` / `legal_privacy`) and falls back to the provided boilerplate
 * when an admin hasn't entered their own yet. Plain text — blank lines start a
 * new paragraph; lines wrapped in [Heading] render as a heading.
 */
export default function LegalPage({ settingsKey, title, fallback }) {
  const { data: settingsRecords = [] } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });
  const settings = settingsRecords[0] || {};
  const content = (settings[settingsKey] || "").trim() || fallback;

  const blocks = useMemo(() => parseLegalContent(content), [content]);
  const sections = useMemo(() => blocks.flatMap((block, i) =>
    block.type === "heading" ? [{ id: `policy-${i}`, title: block.text }] : []
  ), [blocks]);
  const [active, setActive] = useState("");
  const contents = useRef(null);

  // Track the section at the reading line, even when a paragraph is longer
  // than the screen. Only update React as a heading crosses that line.
  useEffect(() => {
    if (sections.length < 2) return;
    const headings = sections.map(({ id }) => document.getElementById(id)).filter(Boolean);
    let frame = 0;
    let last;
    const update = () => {
      frame = 0;
      const line = Math.max(170, window.innerHeight * 0.32);
      let current = "";
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > line) break;
        current = heading.id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = headings.at(-1)?.id || "";
      }
      if (last !== current) setActive(current);
      last = current;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [sections]);

  // Scroll only the sidebar. scrollIntoView here would pull the page itself.
  useEffect(() => {
    const rail = contents.current;
    const link = rail?.querySelector('[aria-current="location"]');
    if (!link || !link.offsetHeight || rail.contains(document.activeElement)) return;
    const edge = rail.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    if (rect.top < edge.top) rail.scrollTop += rect.top - edge.top - 8;
    else if (rect.bottom > edge.bottom) rail.scrollTop += rect.bottom - edge.bottom + 8;
  }, [active]);

  return (
    <main className="relative min-h-dvh overflow-clip bg-background text-foreground">
      <BackgroundVideo sources={settings.background_video_urls?.length ? settings.background_video_urls : DEFAULT_BACKGROUND_VIDEO_SOURCES} />
      <div className="absolute inset-0 bg-background/55 pointer-events-none" />
      <div className="rlt-reading-page relative z-10 mx-auto max-w-6xl px-4 pt-[calc(6.5rem+env(safe-area-inset-top,0px))] pb-24 md:px-8">
        <header id="policy-top" className="rlt-masthead scroll-mt-[calc(6.5rem+var(--safe-top))]">
          <p>Supporter information</p>
          <h1>{title}</h1>
        </header>
        <nav aria-label="Policies" className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {policies.map(([to, name]) => (
            <NavLink key={to} to={to} className="rlt-read-link text-center">{name}</NavLink>
          ))}
        </nav>
        <div className="flex flex-col items-start gap-5 lg:flex-row">
          {sections.length > 1 && (
            <nav ref={contents} aria-label="On this page" className="rlt-policy-nav rlt-read-panel z-10 w-full p-2 lg:max-h-[calc(100dvh-14rem-var(--safe-top))] lg:w-72 lg:shrink-0 lg:overflow-y-auto lg:p-4">
              <label htmlFor="policy-contents" className="rlt-byline mb-3"><List size={16} /> On this page</label>
              <select
                id="policy-contents"
                className="h-12 w-full min-w-0 truncate rounded-lg border border-border bg-background px-3 lg:hidden"
                value={active}
                onChange={(event) => {
                  selectionChanged();
                  const heading = document.getElementById(event.target.value);
                  heading?.focus({ preventScroll: true });
                  heading?.scrollIntoView({ block: "start" });
                }}
              >
                <option value="" disabled>Jump to a section</option>
                {sections.map(({ id, title: label }) => <option value={id} key={id}>{label}</option>)}
              </select>
              <ol className="hidden lg:block">
                {sections.map(({ id, title: label }) => (
                  <li key={id}>
                    <a aria-current={active === id ? "location" : undefined} href={`#${id}`} className="block rounded-md px-2 py-3 text-sm leading-5 text-muted-foreground hover:bg-accent/10 hover:text-accent">
                      {label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <article className="rlt-policy-text rlt-read-panel mx-auto w-full min-w-0 max-w-3xl space-y-4 p-5 sm:p-9">
            {blocks.map((block, i) => {
              if (block.type === "heading") {
                return (
                  <h2 key={i} id={`policy-${i}`} tabIndex={-1} className="scroll-mt-[calc(6.5rem+var(--safe-top))] border-t border-dashed border-border pt-6 font-display text-2xl uppercase leading-tight text-foreground first:border-none first:pt-0">
                    {block.text}
                  </h2>
                );
              }
              return (
                <p key={i} className="whitespace-pre-line text-[15px] leading-7 text-slate-200 md:text-base md:leading-8">{paragraphText(block.text)}</p>
              );
            })}
            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
              <Link to="/faq" className="rlt-read-link">Supporter FAQ</Link>
              <a href="#policy-top" className="rlt-read-link">Back to top <ArrowUp size={16} /></a>
            </div>
          </article>
        </div>
      </div>
    </main>
  );
}
