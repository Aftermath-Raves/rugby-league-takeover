import { selectionChanged } from "@/lib/native/haptics";
import React, { useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight, Bookmark, CalendarDays, ChevronRight, CircleHelp, GalleryHorizontal,
  MapPin, MessageSquare, Newspaper, Package, PenSquare, Plane, Repeat2, Ruler,
  ShoppingBag, Ticket, Trophy, X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { LAS_VEGAS_TIME_ZONE } from "@/lib/vegas-time";
import SocialLinks from "./SocialLinks";

const schedule = [
  ["Events & meetups", "#events", CalendarDays],
  ["Travel packages", "#travel", Plane],
  ["Register interest", "#travel-registration", Ticket],
  ["Find nearby fans", "/forum?view=tools&tool=seats", MapPin],
];

const community = [
  ["Start a post", "/forum?compose=1", PenSquare],
  ["Saved posts", "/forum?view=saved", Bookmark],
  ["Footy tipping", "/forum?view=tools", Trophy],
  ["Swap board", "/swap", Repeat2],
];

const explore = [
  ["Latest news", "/news", Newspaper],
  ["Gallery", "/gallery", GalleryHorizontal],
  ["Fan forum", "/forum", MessageSquare],
  ["Shop merch", "/store", ShoppingBag],
  ["My orders", "/account?tab=orders", Package],
  ["FAQs", "/faq", CircleHelp],
];

function shortDate(kickoff) {
  if (!kickoff || !Number.isFinite(Date.parse(kickoff))) return "TBA";
  return new Date(kickoff).toLocaleDateString("en-AU", { timeZone: LAS_VEGAS_TIME_ZONE, day: "numeric", month: "short" });
}

export default function MobileCommandSheet({ isOpen, onClose, onNavigate, context = "home", cartCount = 0, settings = {} }) {
  const { data: matchups = [] } = useQuery({
    queryKey: ["matchups"],
    queryFn: () => base44.entities.Matchup.list("sort_order", 50),
    enabled: appParams.hasBase44Config && isOpen,
    retry: false,
    meta: { silent: true },
  });
  const fixtures = matchups.filter(m => m.is_published !== false && m.home_team && m.away_team).slice(0, 2);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1280px)");
    const resize = () => { if (desktop.matches) onClose(); };
    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, [onClose]);

  const store = [
    [`Cart (${cartCount})`, "/store?cart=open", ShoppingBag],
    ["Size guide", "/store#sizing", Ruler],
    ["My orders", "/account?tab=orders", Package],
    ["Store support", `mailto:${settings.contact_email || "support@rugbyleaguetakeover.com"}?subject=Store%20Support`, CircleHelp],
  ];

  const renderActions = (links) => (
    <div className="rlt-plan-links grid grid-cols-2 gap-2">
      {links.map(([label, to, Icon]) => {
        const content = <><Icon className="shrink-0 text-accent" size={17} />{label}</>;
        const className = "flex min-h-14 items-center gap-2 rounded-xl border border-input/70 bg-muted/50 px-3 py-2 text-left text-[13px] font-semibold leading-snug hover:border-accent/60 hover:bg-muted";
        if (to.startsWith("#")) {
          return <button key={to} className={className} onClick={() => { onClose(); onNavigate(to); }}>{content}</button>;
        }
        if (to.startsWith("mailto:")) return <a key={to} className={className} href={to} onClick={onClose}>{content}</a>;
        return <Link key={to} className={className} to={to} onClick={onClose}>{content}</Link>;
      })}
    </div>
  );

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[240] bg-black/75" />
        <Dialog.Content aria-describedby={undefined} onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("plan-trigger")?.focus({ preventScroll: true });
        }} onClick={(e) => { if (e.target.closest("button,a")) selectionChanged(); }} className="rlt-plan cmd-glass cmd-sheet fixed inset-x-0 bottom-0 z-[250] mx-auto flex max-h-[88dvh] max-w-xl flex-col overflow-hidden rounded-t-3xl border border-input pb-safe shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-bottom-8">
          <div className="rlt-plan-header flex shrink-0 items-center justify-between border-b border-border px-5 py-4">
            <Dialog.Title className="font-display text-2xl font-semibold uppercase">Plan your Vegas week</Dialog.Title>
            <Dialog.Close className="rlt-control flex" aria-label="Close trip planner"><X size={19} /></Dialog.Close>
          </div>
          <div className="space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
            {context === "store" && renderActions(store)}
            {context === "forum" && renderActions(community)}
            {renderActions(schedule)}
            <button onClick={() => { onClose(); onNavigate("#matchups"); }} className="block w-full rounded-xl border border-accent/30 bg-accent/5 p-4 text-left hover:border-accent">
              <span className="flex items-center justify-between font-display text-lg font-semibold uppercase text-accent">
                Match schedule <ChevronRight size={18} />
              </span>
              {fixtures.map(m => (
                <span key={m.id} className="mt-2 flex justify-between gap-2 text-sm">
                  <span>{m.home_team} v {m.away_team}</span>
                  <span className="shrink-0 text-muted-foreground">{shortDate(m.kickoff)}</span>
                </span>
              ))}
              {fixtures.length > 0 && <span className="mt-2 block text-xs text-muted-foreground">Dates shown in Las Vegas time</span>}
            </button>
            <Link to="/account?tab=interest" onClick={onClose} className="flex min-h-11 items-center justify-between px-1 text-sm font-semibold">
              My travel registration <ArrowUpRight size={16} />
            </Link>
            {renderActions(explore.filter(([, to]) => context !== "store" || !store.some(([, href]) => href === to)))}
            <SocialLinks settings={settings} compact />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
