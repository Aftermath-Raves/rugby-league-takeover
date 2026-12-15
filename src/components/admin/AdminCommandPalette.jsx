import React, { useState, useRef, useMemo, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ShoppingBag, FileText, Users, CalendarDays, MessagesSquare,
  Settings, Megaphone, PackagePlus, CalendarPlus, Newspaper, Download, UserCheck,
  Search, ArrowUpRight, Ban, RefreshCw, X, Plane, Quote, Images, HelpCircle,
  Trophy, Shield, BadgePercent, ScanLine, TicketPercent, UserPlus, Award, ChartColumn,
  Truck, Timer, Film, Flag, PackageCheck, CalendarRange, Star,
} from "lucide-react";
import { queryClientInstance } from "@/lib/query-client";
import { adminLinks } from "./admin-routes";
import { MAX_PINS, moveAdminFocus, readAdminPins, toggleAdminPin } from "./admin-navigation";
import { selectionChanged } from "@/lib/native/haptics";

const commands = [
  ["Overview", "Dashboard, traffic, activity & notes", LayoutDashboard, "/admin/overview"],
  ["Content", "Publishing & editorial", FileText, "/admin/content"],
  ["Events", "Fan events & tickets", CalendarDays, "/admin/events"],
  ["Store", "Products & inventory", ShoppingBag, "/admin/store"],
  ["Community", "View forum posts & moderation", MessagesSquare, "/admin/community"],
  ["People", "View users, accounts & roles", Users, "/admin/people"],
  ["Site settings", "Website configuration", Settings, "/admin/settings"],
  ["Ads", "Campaigns & placements", Megaphone, "/admin/ads"],
  ["New product", "Add store merchandise", PackagePlus, adminLinks.products + "&create=1"],
  ["New event", "Create a fan event", CalendarPlus, "/admin/events?tab=events&create=1"],
  ["New article", "Write a news story", Newspaper, adminLinks.news + "&create=1"],
  ["Export data", "Choose a download", Download, adminLinks.exports],
  ["Refresh data", "Reload active tools", RefreshCw, "refresh"],
  ["Orders & shipping", "View orders, tracking, collection, refunds", ShoppingBag, adminLinks.orders],
  ["Unfulfilled orders", "Paid orders awaiting packing", PackageCheck, adminLinks.fulfil],
  ["Packing", "Orders being packed", PackageCheck, adminLinks.packing],
  ["Registrations", "View registrations & travel sign-ups", UserCheck, adminLinks.registrations],
  ["Pending posts", "Forum moderation", MessagesSquare, adminLinks.forum],
  ["Reported posts", "Forum reports", Flag, adminLinks.reported],
  ["Bans & blocks", "View bans & access restrictions", Ban, "/admin/people?tab=bans"],
  ["Invites & handover", "People", UserPlus, "/admin/people?tab=invites"],
  ["Matchups", "Fixtures & results", Trophy, "/admin/events?tab=matchups"],
  ["Teams", "Team names & crests", Shield, "/admin/events?tab=teams"],
  ["Travel packages", "Content", Plane, "/admin/content?tab=packages"],
  ["Partners", "Content", Award, "/admin/content?tab=partners"],
  ["Testimonials", "Fan reviews", Quote, adminLinks.testimonials],
  ["Gallery", "Photos", Images, "/admin/content?tab=gallery"],
  ["FAQs", "General questions", HelpCircle, "/admin/content?tab=faqs"],
  ["Store FAQs", "Store questions", HelpCircle, "/admin/store?tab=faqs"],
  ["Promo codes", "Store coupons", TicketPercent, "/admin/store?tab=promos"],
  ["Member perks", "Membership discounts", BadgePercent, "/admin/store?tab=member-discounts"],
  ["Bar scanner", "Scanner access", ScanLine, "/admin/store?tab=bar-scanner"],
  ["Sponsors", "Advertiser profiles", Award, "/admin/ads?tab=sponsors"],
  ["Campaign calendar", "Ad schedule", CalendarRange, "/admin/ads?tab=calendar"],
  ["Revenue & reports", "Ad analytics", ChartColumn, "/admin/ads?tab=revenue"],
  ["Shipping & collection", "Delivery rates & pickup", Truck, "/admin/settings?section=shipping"],
  ["Background media", "Rotating videos", Film, "/admin/settings?section=media"],
  ["Countdown", "Timer settings", Timer, "/admin/settings?section=countdown"],
  ["Brand & hero", "Logo, title & buttons", Settings, "/admin/settings?section=hero"],
  ["Section text", "News, travel & merchandise", FileText, "/admin/settings?section=sections"],
  ["Homepage figures", "About stats · supporters, years running and days of events", Users, "/admin/settings?section=figures"],
  ["About & registration", "Homepage story, image and signups", Users, "/admin/settings?section=about"],
  ["Footer & socials", "Profile links & credits", Settings, "/admin/settings?section=footer"],
].map(([label, detail, icon, path], index) => ({ label, detail, icon, path, index }));

export function useAdminPins(userId) {
  const key = "rlt-admin-pins:" + userId;
  const [pins, setPins] = useState(() => {
    try { return userId ? readAdminPins(localStorage.getItem(key), commands) : []; }
    catch { return []; }
  });

  const togglePin = path => {
    const next = toggleAdminPin(pins, path);
    setPins(next);
    try { if (userId) localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* In private browsing, pins last for this session. */ }
  };
  return { pins, togglePin };
}

export function PinnedTools({ pins, onNavigate }) {
  if (!pins.length) return null;
  return (
    <div className="admin-pin-list" onKeyDown={moveAdminFocus}>
      <span className="admin-kicker"><Star size={13} fill="currentColor" /> Pinned</span>
      {pins.map(path => {
        const command = commands.find(item => item.path === path);
        if (!command) return null;
        const Icon = command.icon;
        return (
          <Link key={path} to={path} onClick={onNavigate}>
            <Icon aria-hidden="true" /><span>{command.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

function rank({ label, detail }, query) {
  const name = label.toLowerCase();
  if (name.startsWith(query)) return 0;
  if (name.includes(query)) return 1;
  const text = name + " " + detail.toLowerCase();
  if (query.split(/\s+/).every(word => text.includes(word))) return 2;
  let i = 0;
  for (const letter of text) if (query[i] === letter) i++;
  return i === query.length ? 3 : 4;
}

function Finder({ onClose, pins, togglePin }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pinMode, setPinMode] = useState(false);
  const list = useRef(null);
  const navigate = useNavigate();
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const available = pinMode ? commands.filter(cmd => cmd.path.startsWith("/admin/")) : commands;
    if (!q) return available;
    return available.map(cmd => ({ ...cmd, score: rank(cmd, q) }))
      .filter(cmd => cmd.score < 4).sort((a, b) => a.score - b.score);
  }, [query, pinMode]);
  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, query, pinMode]);

  const execute = cmd => {
    if (!cmd) return;
    if (pinMode) { togglePin(cmd.path); return; }
    if (cmd.path === "refresh") queryClientInstance.invalidateQueries();
    else navigate(cmd.path);
    onClose();
  };
  const selected = results[active];
  const isUnavailable = path => pinMode && pins.length >= MAX_PINS && !pins.includes(path);
  const onKeyDown = e => {
    if (e.nativeEvent.isComposing || !results.length) return;
    if (e.key === "Enter") {
      if (!isUnavailable(selected.path)) {
        selectionChanged();
        execute(selected);
      }
    } else if (e.key === "PageDown") setActive(Math.min(results.length - 1, active + 5));
    else if (e.key === "PageUp") setActive(Math.max(0, active - 5));
    else if (e.key === "ArrowDown") setActive((active + 1) % results.length);
    else if (e.key === "ArrowUp") setActive((active + results.length - 1) % results.length);
    else return;
    e.preventDefault();
  };

  return (
    <Dialog.Content className="admin-finder" aria-describedby={undefined}>
      <Dialog.Title className="sr-only">Find an admin tool</Dialog.Title>
      <div className="flex items-center gap-2 border-b border-border p-3">
        <Search className="h-5 w-5 shrink-0 text-accent" />
        <input
          role="combobox"
          aria-label="Search admin commands"
          aria-expanded="true"
          aria-controls="admin-options"
          aria-activedescendant={results[active] ? "admin-option-" + active : undefined}
          autoComplete="off"
          value={query}
          onChange={event => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          placeholder="Find a tool or action"
          className="min-w-0 flex-1 p-2 text-base"
        />
        <Dialog.Close className="admin-square" aria-label="Close search"><X className="h-5 w-5" /></Dialog.Close>
      </div>
      <div className="admin-finder-meta" aria-live="polite">
        {query ? `${results.length} matching tools` : "All tools"}
        <span aria-hidden="true">↑ ↓ &nbsp; Navigate &nbsp; · &nbsp; Enter &nbsp; {pinMode ? "Toggle pin" : "Open"}</span>
      </div>
      <div role="listbox" id="admin-options" aria-label="Admin commands" className="overflow-y-auto overscroll-contain p-2" ref={list}>
        {results.map(({ label, detail, icon: Icon, index, path }, i) => (
          <button
            key={label}
            id={"admin-option-" + i}
            type="button" role="option" tabIndex={-1} aria-selected={i === active}
            aria-disabled={isUnavailable(path)}
            aria-label={pinMode ? `${label}, ${pins.includes(path) ? "pinned" : "not pinned"}` : undefined}
            onClick={() => { if (!isUnavailable(path)) execute(results[i]); }}
            onPointerMove={event => { if (event.pointerType === "mouse") setActive(i); }}
            className="flex w-full items-center gap-3 rounded-lg p-3 text-left aria-selected:bg-primary/10"
          >
            <Icon className="h-5 w-5 shrink-0 text-accent" />
            <span className="min-w-0 flex-1 text-sm font-semibold">{label}
              <span className="block text-xs font-normal text-muted-foreground">{detail}</span>
            </span>
            {pinMode || pins.includes(path) ? (
              <Star className="h-4 w-4 shrink-0 text-accent" fill={pins.includes(path) ? "currentColor" : "none"}>
                <title>{pins.includes(path) ? "Pinned" : "Not pinned"}</title>
              </Star>
            ) : index < 8 ? <kbd className="text-xs text-muted-foreground">{/Mac/.test(navigator.platform) ? "⌘" : "Ctrl + "}{index+1}</kbd> :
              <ArrowUpRight className="h-4 w-4 text-muted-foreground" />}
          </button>
        ))}
      </div>
      <div className="admin-finder-footer">
        <span role="status">
          {pinMode && pins.length === MAX_PINS ? "Unpin a tool to add another" :
            pinMode ? `Select tools to pin · ${pins.length}/${MAX_PINS}` : `${pins.length} of ${MAX_PINS} pinned`}
        </span>
        <button
          type="button" className="admin-shortcut" aria-pressed={pinMode}
          onClick={() => {
            setPinMode(value => !value);
            setActive(0);
            setQuery("");
            list.current?.closest(".admin-finder")?.querySelector("input")?.focus();
          }}
        >
          <Star fill={pinMode ? "currentColor" : "none"} aria-hidden="true" />
          {pinMode ? "Done" : "Pin tools"}
        </button>
      </div>
      {!results.length && <p role="status" className="p-6 text-center text-sm text-muted-foreground">No matching tools. Try “orders” or “news”.</p>}
    </Dialog.Content>
  );
}

export default function AdminCommandPalette({ isOpen, onClose, pins, togglePin }) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[299] bg-black/70" />
        <Finder onClose={onClose} pins={pins} togglePin={togglePin} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
