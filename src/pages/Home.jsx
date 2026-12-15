import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import AdSlot from "@/components/ads/AdSlot";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import HeroSection from "@/components/public/HeroSection";
import BackgroundVideo from "@/components/public/BackgroundVideo";
import SocialLinks from "@/components/public/SocialLinks";
import CountdownTimer from "@/components/public/CountdownTimer";
import MatchupsSection from "@/components/public/MatchupsSection";
import LazySection from "@/components/public/LazySection";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, HelpCircle, Repeat2, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { hideBrokenImage } from "@/lib/img-fallback";
import { scrollToAnchor } from "@/lib/scroll-to-anchor";

import { selectionChanged } from "@/lib/native/haptics";

function FanGuide({ settings }) {
  return (
    <section aria-labelledby="fan-guide" className="vegas-guide">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <h2 id="fan-guide" className="sr-only">Plan your Vegas week</h2>
        <div className="vegas-guide-links" onClick={e => { if (e.target.closest("a")) selectionChanged(); }}>
          <a href="#matchups" onClick={(event) => { event.preventDefault(); scrollToAnchor("#matchups"); }}>
            <CalendarDays /> Match schedule <ArrowRight />
          </a>
          <Link to="/forum?view=tools&tool=seats"><Users /> Find nearby fans <ArrowRight /></Link>
          <Link to="/swap"><Repeat2 /> Swap board <ArrowRight /></Link>
          <Link to="/faq"><HelpCircle /> Fan FAQs <ArrowRight /></Link>
        </div>
        <a href={settings.social_facebook_url || "https://www.facebook.com/groups/663237792349090"}
          target="_blank" rel="noopener noreferrer" className="vegas-group">
          Join {settings.facebook_fans ? `${settings.facebook_fans} fans` : "the fan group"} on Facebook <ArrowUpRight size={15} />
        </a>
      </div>
    </section>
  );
}

// Lazy-loaded sections
const NewsSection = lazy(() => import("@/components/public/NewsSection"));
const AboutSection = lazy(() => import("@/components/public/AboutSection"));
const TravelSection = lazy(() => import("@/components/public/TravelSection"));
const EventsSection = lazy(() => import("@/components/public/EventsSection"));
const MerchSection = lazy(() => import("@/components/public/MerchSection"));
const PartnersSection = lazy(() => import("@/components/public/PartnersSection"));
const TestimonialsSection = lazy(() => import("@/components/public/TestimonialsSection"));

const stadiumVideoUrls = [
  "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/7753542d9_b39f245c-2207-4f31-bd97-2cb52f47dc3a.mov",
  "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/bf55ac1e7_allegiantstadiumparadisenevadaclaytonhaamallegiantallegiantstadiumparadis.mp4"
];

const defaultNews = [
  {
    title: "Rugby League Takeover lands in Las Vegas",
    body: "The supporter invasion is building. Rugby League fans from across Australia are preparing for another unforgettable Vegas week.",
    image_url: "https://images.unsplash.com/photo-1605833556294-ea5c7a74f57d?auto=format&fit=crop&w=1200&q=80",
    published_date: "2026-03-01",
    author: "RLT Vegas",
    is_published: true,
  },
  {
    title: "Travel packages coming soon",
    body: "Air, accommodation, events and more are being prepared. Register your interest to be first to hear when packages drop.",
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

const defaultPackages = [
  { name: "Travel Package 1", description: "Flights, accommodation and event access details coming soon.", is_coming_soon: true, sort_order: 1 },
  { name: "Travel Package 2", description: "A premium Vegas supporter experience is being prepared.", is_coming_soon: true, sort_order: 2 },
  { name: "Travel Package 3", description: "More options for groups, families and passionate fans coming soon.", is_coming_soon: true, sort_order: 3 },
];

const defaultEvent = {
  title: "Stadium Swim",
  blurb: "Stadium Swim plans are building for the end of February, with more fan meetups and Vegas supporter experiences to be announced soon.",
  photo_urls: [
    "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/4d882498b_57895bb2-6bf0-4062-bbf3-78c2b309651a.jpeg",
    "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/d22e13269_e3e79af1-bdf3-43c5-81a9-13e918072b94.jpg"
  ],
  is_coming_soon: true,
};

// Fallback marquee when the admin hasn't set one in Site Content.
const DEFAULT_TICKER_LINES = [
  "LAS VEGAS TAKEOVER 2027",
  "RUGBY LEAGUE GLOBAL INVASION",
  "VIP TRAVEL PACKAGES DROPPING SOON",
  "EXCLUSIVE FAN EVENTS & MEETUPS",
  "STADIUM SWIM PARTIES",
];

// Admins edit the ticker as one item per line (emoji welcome). Colours
// alternate gold/red automatically so the Vegas look is preserved without
// asking anyone to pick one.
function parseTickerItems(raw) {
  const lines = String(raw || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const source = lines.length ? lines : DEFAULT_TICKER_LINES;
  return source.map((text, i) => ({ text, type: i % 2 === 0 ? "gold" : "red" }));
}

const slotSymbols = [
  ["♦", "♠", "♦"],
  ["★", "★", "★"],
  ["♥", "♣", "♥"],
  ["7", "7", "7"],
];

const BulbRow = React.memo(function BulbRow({ isTop }) {
  return (
    <div className={`absolute left-0 right-0 w-full flex justify-between px-2 pointer-events-none overflow-hidden h-2 ${isTop ? "top-1" : "bottom-1"}`}>
      {Array.from({ length: 40 }).map((_, i) => {
        const index = isTop ? i : i + 2;
        let animateClass = "";
        if (index % 4 === 0) animateClass = "animate-vegas-gold-1 bg-amber-400";
        else if (index % 4 === 1) animateClass = "animate-vegas-red-1 bg-red-500";
        else if (index % 4 === 2) animateClass = "animate-vegas-gold-2 bg-amber-400";
        else animateClass = "animate-vegas-red-2 bg-red-500";

        return (
          <span
            key={i}
            className={`w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full ${animateClass} shadow-md transition-all duration-300`}
          />
        );
      })}
    </div>
  );
});

export default function Home() {
  const { isAuthenticated } = useAuth();
  // Pause the Vegas ticker's 80+ LED/marquee animations while it's off-screen
  // — a large iOS CPU/battery saving with zero visual change.
  const reduced = useReducedMotion();
  const tickerRef = useRef(null);
  const [tickerVisible, setTickerVisible] = useState(true);
  useEffect(() => {
    if (!tickerRef.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setTickerVisible(entry.isIntersecting),
      { rootMargin: "100px 0px" }
    );
    observer.observe(tickerRef.current);
    return () => observer.disconnect();
  }, []);
  const queriesEnabled = appParams.hasBase44Config;
  const { data: settingsRecords = [], isLoading: isLoadingSettings } = useQuery({ queryKey: ["siteSettings"], queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1), enabled: queriesEnabled });
  const { data: news = [] } = useQuery({ queryKey: ["news"], queryFn: () => base44.entities.NewsArticle.list("-published_date", 20), enabled: queriesEnabled });
  const { data: packages = [] } = useQuery({ queryKey: ["packages"], queryFn: () => base44.entities.TravelPackage.list("sort_order", 20), enabled: queriesEnabled });
  const { data: events = [] } = useQuery({ queryKey: ["events"], queryFn: () => base44.entities.EventContent.list("-updated_date", 5), enabled: queriesEnabled });

  const settings = settingsRecords[0] || {};
  // Admin-editable marquee (Site Content → Brand & Hero); falls back to the
  // built-in lines when unset.
  const tickerItems = parseTickerItems(settings.ticker_items);
  const visibleNews = (news.length ? news : defaultNews).filter((article) => article.is_published !== false).slice(0, 6);
  const visiblePackages = packages.length ? packages : defaultPackages;
  const event = events[0] || defaultEvent;
  const videoSources = settings.background_video_urls?.length ? settings.background_video_urls : stadiumVideoUrls;
  const accountLinks = isAuthenticated
    ? [{ label: "My Account", href: "/account" }]
    : [{ label: "Sign In", href: "/login" }, { label: "Register", href: "/register" }];

  return (
    <main className="relative min-h-dvh overflow-hidden bg-background text-foreground">
      <BackgroundVideo sources={videoSources} />
      <div className="relative z-10">
        <HeroSection settings={settings} settingsLoading={isLoadingSettings} />
        <CountdownTimer settings={settings} />
        <div ref={tickerRef} className={`vegas-lights relative w-full overflow-hidden border-y-2 border-amber-500/60 bg-neutral-950 py-5 shadow-[0_0_20px_rgba(245,158,11,0.25)] ${tickerVisible ? "" : "ticker-paused"}`}>
          <p className="sr-only">{tickerItems.map(item => item.text).join(" • ")}</p>
          <BulbRow isTop={true} />
          
          <div className="animate-marquee flex items-center gap-8" aria-hidden="true">
            {Array(4).fill(tickerItems).flat().map((item, idx) => (
              <div key={idx} className="flex items-center gap-8">
                <span className={`font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.25em] whitespace-nowrap ${
                  item.type === "gold" ? "vegas-neon-text-gold" : "vegas-neon-text-red"
                }`}>
                  {item.text}
                </span>
                <span className="vegas-reels">
                  <span>{slotSymbols[idx % slotSymbols.length][0]}</span>
                  <span className="scale-110">{slotSymbols[idx % slotSymbols.length][1]}</span>
                  <span>{slotSymbols[idx % slotSymbols.length][2]}</span>
                </span>
              </div>
            ))}
          </div>

          <BulbRow isTop={false} />
        </div>

        <FanGuide settings={settings} />

        {/* Matchups */}
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <MatchupsSection />
        </motion.div>

        {/* News Section */}
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={450}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-[450px]" />}>
              <NewsSection articles={visibleNews} settings={settings} />
            </Suspense>
          </LazySection>
        </motion.div>

        {/* Match Day Events */}
        <motion.div
          id="events"
          style={{ scrollMarginTop: "80px" }}
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={500}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-[500px]" />}>
              <EventsSection events={events.length ? events : [defaultEvent]} event={event} />
            </Suspense>
          </LazySection>
        </motion.div>

        {/* Sponsored — mid content ad */}
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <div className="mx-auto max-w-5xl px-4 py-8">
            <AdSlot position="in-feed" size="leaderboard" className="w-full" />
          </div>
        </motion.div>

        {/* Merch Store Highlight */}
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={450}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-[450px]" />}>
              <MerchSection settings={settings} />
            </Suspense>
          </LazySection>
        </motion.div>

        {/* Travel Interest / Registration */}
        <motion.div
          id="travel"
          style={{ scrollMarginTop: "80px" }}
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={500}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-[500px]" />}>
              <TravelSection packages={visiblePackages} settings={settings} />
            </Suspense>
          </LazySection>
        </motion.div>

        {/* About Section */}
        <motion.div
          id="about"
          style={{ scrollMarginTop: "80px" }}
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={350}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-[350px]" />}>
              <AboutSection settings={settings} />
            </Suspense>
          </LazySection>
        </motion.div>

        {/* Sponsored — bottom content ad */}
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <div className="mx-auto max-w-5xl px-4 py-8">
            <AdSlot position="banner-bottom" size="banner" className="w-full" />
          </div>
        </motion.div>

        {/* Partners Section */}
        <motion.div
          id="partners"
          style={{ scrollMarginTop: "80px" }}
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={250}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-64" />}>
              <PartnersSection settings={settings} />
            </Suspense>
          </LazySection>
        </motion.div>

        {/* Testimonials Section */}
        <motion.div
          id="testimonials"
          style={{ scrollMarginTop: "80px" }}
          initial={reduced ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LazySection height={350}>
            <Suspense fallback={<div data-section-loading="" className="animate-pulse bg-muted/5 border-y border-border/20 h-[350px]" />}>
              <TestimonialsSection settings={settings} />
            </Suspense>
          </LazySection>
        </motion.div>
        <footer className="vegas-footer border-t border-border bg-secondary/90 backdrop-blur-sm">
          {/* Footer nav links */}
          <div className="px-5 py-8 md:py-12">
            <div className="mx-auto max-w-5xl">
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary mb-3">Explore</p>
                  <ul className="space-y-2">
                    {[
                      { label: "Latest News", href: "/news" },
                      { label: "Events", href: "/#events" },
                      { label: "FAQs", href: "/faq" },
                      { label: "About Us", href: "/#about" },
                      { label: "Travel Packages", href: "/#travel" },
                    ].map((link) => (
                      <li key={link.label}><Link to={link.href} onClick={(e) => { if (link.href.startsWith("/#")) { e.preventDefault(); scrollToAnchor(link.href.slice(1)); } }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">{link.label}</Link></li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary mb-3">Community</p>
                  <ul className="space-y-2">
                    {[{label:"Forum", href:"/forum"}, {label:"Merch Store", href:"/store"}, {label:"Partners", href:"/#partners"}, {label:"Testimonials", href:"/#testimonials"}].map((link) => (
                      <li key={link.label}><Link to={link.href} onClick={(e) => { if (link.href.startsWith("/#")) { e.preventDefault(); scrollToAnchor(link.href.slice(1)); } }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">{link.label}</Link></li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary mb-3">Account</p>
                  <ul className="space-y-2">
                    {accountLinks.map((link) => (
                      <li key={link.label}><Link to={link.href} onClick={(e) => { if (link.href.startsWith("/#")) { e.preventDefault(); scrollToAnchor(link.href.slice(1)); } }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">{link.label}</Link></li>
                    ))}
                  </ul>
                </div>
                <div className="col-span-2 sm:col-span-3 lg:col-span-1">
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary mb-3">Connect</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">Join the movement. Rugby League's biggest fan invasion of Las Vegas.</p>
                  <SocialLinks settings={settings} compact className="mt-3" />
                  <div className="mt-3 flex items-center gap-1">
                    <span className="inline-block h-1 w-6 bg-primary" />
                    <span className="inline-block h-1 w-4 bg-accent" />
                    <span className="inline-block h-1 w-2 bg-primary/50" />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Bottom bar */}
          <div className="border-t border-border/50 px-5 py-5">
            <div className="mx-auto flex max-w-5xl flex-col items-center gap-2 sm:flex-row sm:justify-between">
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-muted-foreground">{settings.footer_text || `Rugby League Takeover Las Vegas © ${new Date().getFullYear()}`}</p>
                {settings.contact_email && (
                  <a href={`mailto:${settings.contact_email}`} className="text-[10px] text-primary/80 hover:text-primary transition-colors">{settings.contact_email}</a>
                )}
                <Link to="/terms" className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 hover:text-foreground transition-colors">Terms</Link>
                <span className="text-muted-foreground/30">·</span>
                <Link to="/privacy" className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 hover:text-foreground transition-colors">Privacy</Link>
                <span className="text-muted-foreground/30">·</span>
                <Link to="/shipping" className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 hover:text-foreground transition-colors">Shipping</Link>
                <span className="text-muted-foreground/30">·</span>
                <Link to="/refunds" className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 hover:text-foreground transition-colors">Refunds &amp; Exchanges</Link>

              </div>
              <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">
                <span>Powered by</span>
                <span className="inline-flex items-center border border-sky-400/25 bg-white px-2.5 py-1.5 shadow-[0_0_18px_rgba(14,165,233,0.22)]">
                  <img
                    src="https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/830b4f67c_deneoailq.png"
                    alt="DENEO.AI"
                    onError={hideBrokenImage}
                    className="h-5 w-auto object-contain sm:h-6"
                    loading="lazy"
                  />
                </span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
