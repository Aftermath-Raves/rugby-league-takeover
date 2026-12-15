import React, { useEffect, useState } from "react";
import { motion, useScroll, useMotionValueEvent, useReducedMotion } from "framer-motion";
import { selectionChanged } from "@/lib/native/haptics";
import AdminCommandPalette, { PinnedTools, useAdminPins } from "./AdminCommandPalette";
import { hasAdminFeedback, moveAdminFocus } from "./admin-navigation";
import AdminSkyline from "./AdminSkyline";
import AdminIndicator from "./AdminIndicator";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import {
  LayoutDashboard, FileText, CalendarDays, ShoppingBag, MessagesSquare,
  Users, Settings, ExternalLink, LogOut, Menu, X, ChevronLeft, ChevronRight,
  Download, MoreHorizontal, Megaphone, Search, RefreshCw, PackageCheck, ShieldAlert, ArrowUp,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import {
  getActiveMobileAdminTab, getAdminSectionLabel, mobileMoreAdminItems, mobilePrimaryAdminTabs,
} from "@/lib/admin-mobile-nav";
import AdminPullToRefresh from "./AdminPullToRefresh";
import AdminOfflineBanner from "./AdminOfflineBanner";
import { adminLinks } from "./admin-routes";
import "./admin.css";

function feedback(event) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (hasAdminFeedback(event.target)) selectionChanged();
}

function ScrollControls() {
  const { scrollY, scrollYProgress } = useScroll();
  const reduce = useReducedMotion();
  const [showTop, setShowTop] = useState(false);
  useMotionValueEvent(scrollY, "change", value => {
    if (showTop !== (value > 440)) setShowTop(value > 440);
  });
  return (
    <>
      {!reduce && <motion.span aria-hidden="true" className="admin-progress" style={{ scaleX: scrollYProgress }} />}
      {showTop && (
        <button
          className="admin-square admin-to-top" type="button" aria-label="Back to top" title="Back to top"
          onClick={() => {
            document.getElementById("admin-heading")?.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
          }}
        >
          <ArrowUp />
        </button>
      )}
    </>
  );
}

const navItems = [
  { to: "/admin/overview",  label: "Overview",  icon: LayoutDashboard, key: "1" },
  { to: "/admin/content",   label: "Content",   icon: FileText,        key: "2" },
  { to: "/admin/events",    label: "Events",     icon: CalendarDays,    key: "3" },
  { to: "/admin/store",     label: "Store",      icon: ShoppingBag,     key: "4", badgeKey: "store" },
  { to: "/admin/community", label: "Community",  icon: MessagesSquare,  key: "5", badgeKey: "community" },
  { to: "/admin/people",    label: "People",     icon: Users,           key: "6" },
  { to: "/admin/settings",  label: "Settings",   icon: Settings,        key: "7" },
  { to: "/admin/ads",       label: "Ads",        icon: Megaphone,       key: "8" },
];

const titles = {
  Overview: "Overview",
  Content: "Publishing",
  Events: "Events & matchups",
  Store: "Store",
  Community: "Community",
  People: "People & access",
  Settings: "Site settings",
  Ads: "Ads & sponsors",
};

const mobileIconMap = {
  LayoutDashboard, FileText, CalendarDays, ShoppingBag, MessagesSquare, Users, Settings,
  ExternalLink, Download, MoreHorizontal, Megaphone, RefreshCw, LogOut,
};
const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl + ";

function LocalTime() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  const time = { hour: "numeric", minute: "2-digit" };
  return (
    <div className="admin-clocks">
      <span>Local <b>{now.toLocaleTimeString("en-AU", time)}</b></span>
      <span>Las Vegas <b>{now.toLocaleTimeString("en-US", { ...time, timeZone: "America/Los_Angeles" })}</b></span>
    </div>
  );
}

// Count only. The previous entity filter downloaded full customer records,
// and passing an array to .match() failed to find actionable orders.
function useBadgeCounts() {
  const options = {
    staleTime: 60000, refetchInterval: 60000, refetchOnWindowFocus: "always",
    retry: false, meta: { silent: true },
  };
  const { data: store } = useQuery({
    ...options, queryKey: ["orders", "awaiting-dispatch-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("store_orders")
        .select("id", { count: "exact", head: true }).in("status", ["paid", "packing"]);
      if (error) throw error;
      return count;
    },
  });
  const { data: community } = useQuery({
    ...options, queryKey: ["forumPosts", "moderation-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("forum_posts_view")
        .select("id", { count: "exact", head: true }).is("deleted_at", null).not("is_published", "is", true);
      if (error) throw error;
      return count;
    },
  });
  return { store, community };
}

function WorkLinks({ counts, onNavigate }) {
  return (
    <div className="admin-inbox">
      <Link to={adminLinks.orders} onClick={onNavigate}>
        <PackageCheck /> Orders {counts.store > 0 && <b>{counts.store}</b>}
      </Link>
      <Link to={adminLinks.forum} onClick={onNavigate}>
        <ShieldAlert /> Review {counts.community > 0 && <b>{counts.community}</b>}
      </Link>
    </div>
  );
}

export default function AdminLayout({ children }) {
  const { user } = useAuth();
  const { pins, togglePin } = useAdminPins(user?.id);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const loading = useIsFetching() > 0;
  const badgeCounts = useBadgeCounts();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("rlt-admin-compact") === "yes"; } catch { return false; }
  });
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const activeMobileTab = getActiveMobileAdminTab(location.pathname);
  const currentSection = getAdminSectionLabel(location.pathname);
  const refresh = () => queryClient.invalidateQueries();
  const logout = () => base44.auth.logout("/");

  useEffect(() => {
    try { localStorage.setItem("rlt-admin-compact", collapsed ? "yes" : "no"); } catch { /* Optional preference. */ }
  }, [collapsed]);

  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || e.repeat) return;
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMobileMoreOpen(false);
        selectionChanged();
        setCommandPaletteOpen(open => !open);
        return;
      }
      const item = navItems.find(n => n.key === e.key);
      if (item) {
        e.preventDefault();
        setCommandPaletteOpen(false);
        selectionChanged();
        navigate(item.to);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  const activeTool = new URLSearchParams(location.search).get("tab");
  const activeSetting = new URLSearchParams(location.search).get("section");
  useEffect(() => {
    setMobileMoreOpen(false);
    if (!location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, activeTool, activeSetting, location.hash]);

  function handleAction(action) {
    setMobileMoreOpen(false);
    if (action === "export") navigate(adminLinks.exports);
    if (action === "refresh") refresh();
    if (action === "logout") logout();
  }

  return (
    <div className="rlt-admin min-h-dvh text-foreground" onClickCapture={feedback}>
      <header className="admin-header">
        <button type="button" aria-label="Open admin navigation" className="admin-square lg:hidden" onClick={() => setMobileMoreOpen(true)}>
          <Menu />
        </button>
        <Link className="admin-brand" to="/admin/overview" aria-label="Rugby League Takeover admin overview">
          <img src="/icons/icon-192.png" alt="" width="42" height="42" />
          <span><small>Admin</small><strong>Rugby League Takeover</strong></span>
        </Link>
        <button className="admin-search" onClick={() => setCommandPaletteOpen(true)} aria-label="Open command palette">
          <Search />
          <span>Find a tool or action</span>
          <kbd>{shortcut}K</kbd>
        </button>
        <LocalTime />
        <ScrollControls />
        <button type="button" className="admin-square" onClick={refresh} title="Refresh data" aria-label="Refresh admin data" aria-busy={loading}>
          <RefreshCw className={loading ? "animate-spin" : undefined} />
        </button>
        <Link to="/" className="admin-site"><ExternalLink /> View site</Link>
      </header>
      <AdminOfflineBanner />
      <div className="flex">
        <aside className="admin-sidebar" data-compact={collapsed}>
          <div className="admin-side-top">
            {!collapsed && <span>Manage</span>}
            <button
              onClick={() => setCollapsed(v => !v)}
              className="admin-square"
              aria-label={collapsed ? "Expand admin navigation" : "Collapse admin navigation"}
            >
              {collapsed ? <ChevronRight /> : <ChevronLeft />}
            </button>
          </div>
          <nav aria-label="Admin navigation" onKeyDown={moveAdminFocus}>
            {navItems.map(({ to, label, icon: Icon, key, badgeKey }) => (
              <NavLink key={to} to={to} aria-label={label} title={label}>
                {label === currentSection && <AdminIndicator group="sidebar" />}
                <Icon />
                {!collapsed && <span>{label}</span>}
                {badgeCounts[badgeKey] > 0
                  ? <b className="admin-count">{badgeCounts[badgeKey] > 99 ? "99+" : badgeCounts[badgeKey]}</b>
                  : !collapsed && <kbd>{shortcut}{key}</kbd>}
              </NavLink>
            ))}
          </nav>
          {!collapsed && <PinnedTools pins={pins} />}
          <Link to={adminLinks.exports} className="admin-export" aria-label="Export data" title="Export data">
            <Download />{!collapsed && "Export data"}
          </Link>
          <div className="admin-identity">
            {!collapsed && <>
              {user?.avatar_url && <img src={user.avatar_url} width="32" height="32" alt="" />}
              <span>{user?.full_name || "Administrator"}<small title={user?.email}>{user?.email}</small></span>
            </>}
            <button className="admin-square" title="Log out" aria-label="Log out" onClick={logout}><LogOut /></button>
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <div className="admin-stage">
            <div className="admin-route-banner">
              <AdminSkyline />
              <div key={currentSection} className="admin-heading-group">
                <span className="admin-kicker">Las Vegas <span aria-hidden="true">✦</span> Admin</span>
                <h1 tabIndex={-1} id="admin-heading">{titles[currentSection] || "Overview"}</h1>
              </div>
              <WorkLinks counts={badgeCounts} />
            </div>
            <AdminPullToRefresh>{children}</AdminPullToRefresh>
          </div>
        </main>
      </div>

      <Dialog.Root open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="admin-scrim fixed inset-0 z-[70] bg-black/70" />
          <Dialog.Content className="admin-more ios-scroll" aria-describedby={undefined}>
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-display text-2xl uppercase">Admin menu</Dialog.Title>
              <Dialog.Close className="admin-square" aria-label="Close admin controls"><X /></Dialog.Close>
            </div>
            <WorkLinks counts={badgeCounts} onNavigate={() => setMobileMoreOpen(false)} />
            <PinnedTools pins={pins} onNavigate={() => setMobileMoreOpen(false)} />
            <nav aria-label="All admin sections" onKeyDown={moveAdminFocus}>
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={() => setMobileMoreOpen(false)}><Icon />{label}</NavLink>
              ))}
            </nav>
            <div className="admin-more-actions">
              {mobileMoreAdminItems.filter(item => item.kind !== "route").map(item => {
                const Icon = mobileIconMap[item.icon];
                return item.kind === "link" ? (
                  <Link key={item.label} to={item.to}><Icon />{item.label}</Link>
                ) : (
                  <button key={item.label} onClick={() => handleAction(item.action)}><Icon />{item.label}</button>
                );
              })}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <nav aria-label="Admin sections" onKeyDown={moveAdminFocus} className="admin-dock ios-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-border/70 lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-2 pt-2">
          {mobilePrimaryAdminTabs.map((item) => {
            const Icon = mobileIconMap[item.icon] || MoreHorizontal;
            const isActive = mobileMoreOpen ? item.kind === "more" : activeMobileTab === item.label;
            const content = (
              <>
                {isActive && <AdminIndicator group="dock" />}
                <Icon className="h-5 w-5" />
                <span className="max-w-full truncate">{item.label}</span>
                {item.badgeKey && badgeCounts[item.badgeKey] > 0 && (
                  <span className="absolute right-3 top-1 flex h-4 min-w-[16px] items-center justify-center bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {badgeCounts[item.badgeKey] > 9 ? "9+" : badgeCounts[item.badgeKey]}
                  </span>
                )}
              </>
            );

            if (item.kind === "more") {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setMobileMoreOpen(true)}
                  className="ios-tabbar-item" data-active={isActive}
                  aria-expanded={mobileMoreOpen}
                  aria-label="Open admin controls"
                >
                  {content}
                </button>
              );
            }

            return (
              <NavLink
                key={item.label}
                to={item.to}
                className="ios-tabbar-item" data-active={isActive}
              >
                {content}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* ── Command Palette ── */}
      <AdminCommandPalette
        pins={pins} togglePin={togglePin}
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
