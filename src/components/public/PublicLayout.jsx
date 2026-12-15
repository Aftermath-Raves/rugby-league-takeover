import React, { lazy, Suspense, useEffect, useState } from "react";
import { LoadingFallback } from '@/components/ui/LoadingFallback';
import { NavLink, Link, useLocation, useOutlet, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Home, ShoppingBag, MessageSquare, User, ShieldCheck, Compass } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { useAuth } from "@/lib/AuthContext";
import SiteNav from "./SiteNav";
import ScrollProgressBar from "./ScrollProgressBar";
import AdSlot from "@/components/ads/AdSlot";
import PublicOfflineBanner from "@/components/PublicOfflineBanner";
import { selectionChanged, mediumImpact } from "@/lib/native/haptics";
import { scrollToAnchor } from "@/lib/scroll-to-anchor";

const MobileCommandSheet = lazy(() => import("./MobileCommandSheet"));

export default function PublicLayout() {
  const reduced = useReducedMotion();
  const { isAdmin, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { pathname } = location;
  const isHome = pathname === "/";
  const outlet = useOutlet();
  const [isPlanOpen, setIsPlanOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const handleNavigate = (hash) => {
    // Land on home first when needed. scrollToAnchor polls until the target
    // section mounts and is robust to the lazy sections reflowing mid-scroll.
    if (location.pathname !== "/") navigate("/");
    scrollToAnchor(hash, hash === "#travel-registration" ? { prescroll: "#travel" } : undefined);
  };
  
  const { data: settingsRecords = [], isLoading: isLoadingSettings } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    enabled: appParams.hasBase44Config,
  });

  const prefetchRoute = (href) => {
    try {
      if (href === "/") import("@/pages/Home");
      else if (href === "/store") import("@/pages/Store");
      else if (href === "/forum") import("@/pages/Forum");
      else if (href === "/admin") import("@/pages/Admin");
      else if (href === "/account") import("@/pages/Account");
    } catch {}
  };

  const dockLink = (href, label, Icon) => (
    <NavLink to={href} aria-label={label}
      onMouseEnter={() => prefetchRoute(href)}
      onTouchStart={() => prefetchRoute(href)}
      onClick={() => {
        selectionChanged();
        if (pathname === href) window.scrollTo({ top: 0, behavior: "auto" });
      }}
      className="ios-tabbar-item rlt-dock-entry">
      {({ isActive }) => (
        <>
          {isActive && <motion.span aria-hidden="true" layoutId="dock-focus" className="rlt-dock-active"
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 34 }} />}
          {href === "/account" && user?.avatar_url
            ? <img src={user.avatar_url} alt="" className="h-[22px] w-[22px] rounded-lg object-cover" />
            : <Icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />}
          <span>{label}</span>
          {href === "/store" && cartCount > 0 && <span className="rlt-dock-badge">{cartCount > 9 ? "9+" : cartCount}</span>}
        </>
      )}
    </NavLink>
  );

  useEffect(() => {
    const updateCartCount = () => {
      try {
        const items = JSON.parse(localStorage.getItem("rlt_cart") || "[]");
        setCartCount(items.reduce((sum, item) => sum + Number(item.quantity || 0), 0));
      } catch {
        setCartCount(0);
      }
    };

    updateCartCount();
    window.addEventListener("rlt_cart_changed", updateCartCount);
    window.addEventListener("storage", updateCartCount);
    return () => {
      window.removeEventListener("rlt_cart_changed", updateCartCount);
      window.removeEventListener("storage", updateCartCount);
    };
  }, []);

  return (
    <div className="rlt-public min-h-dvh bg-background text-foreground flex flex-col">
      {/* Skip to content — visible only when focused (keyboard users) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[300] focus:border focus:border-primary focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-foreground"
      >
        Skip to content
      </a>

      {/* Neon scroll progress indicator */}
      <ScrollProgressBar />

      {/* Top Site Navigation */}
      <SiteNav settings={settingsRecords[0] || {}} settingsLoading={isLoadingSettings} />

      {/* Offline indicator — sticky, renders nothing while online */}
      <PublicOfflineBanner />

      {/* Sponsored Ad Slot — banner top, above content, all pages. The wrapper
          collapses (empty:hidden) when there's no ad so it never leaves a gap.
          All padding — nav clearance, gutter, bottom spacing — lives on the
          WRAPPER, never on the AdSlot: the slot is the element carrying
          aspect-ratio/min-height, so padding there is subtracted from the
          reserved box instead of added around it. With pt-[4.5rem] on the slot
          a 728×90 leaderboard rendered 696×86 starting 72px down and spilled
          68px past the bottom border, over the top of the page content.
          `relative z-10` lifts it above the home page's fixed BackgroundVideo
          layer (z-0): unpositioned, the banner painted underneath it and was
          invisible even when an ad loaded. */}
      <div className="empty:hidden relative z-10 w-full border-b border-border/30 pt-[calc(5rem+env(safe-area-inset-top,0px))] rlt-banner">
        <AdSlot
          position="banner-top"
          size="banner"
          className="mx-auto block w-full max-w-5xl"
        />
      </div>

      {/* Content wrapper with page transition animation */}
      <div id="main-content" className="flex-1 pb-[calc(6rem+var(--safe-bottom))] xl:pb-0">
        {/* Instant native-style tab switching: new page mounts immediately with a
            quick fade-in — no exit-animation wait between routes. */}
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<LoadingFallback />}>{outlet}</Suspense>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Sponsored Ad Slot — above footer, all pages */}
      <div className="relative z-10 w-full border-t border-border/30">
        <div className="mx-auto max-w-5xl px-4 py-6 empty:hidden">
          <AdSlot position="footer" size="leaderboard" className="w-full" />
        </div>
      </div>

      {/* Site-wide footer (non-Home pages — Home renders its own rich footer) */}
      {!isHome && (
        <footer className="rlt-site-end border-t border-border bg-background px-5 pt-7 text-center">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">
            {settingsRecords[0]?.footer_text || `Rugby League Takeover Las Vegas © ${new Date().getFullYear()}`}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <Link to="/terms" className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-foreground transition-colors">Terms &amp; Conditions</Link>
            <span className="text-muted-foreground/30">·</span>
            <Link to="/privacy" className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-foreground transition-colors">Privacy Policy</Link>
            <span className="text-muted-foreground/30">·</span>
            <Link to="/shipping" className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-foreground transition-colors">Shipping</Link>
            <span className="text-muted-foreground/30">·</span>
            <Link to="/refunds" className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-foreground transition-colors">Refunds &amp; Exchanges</Link>
          </div>
        </footer>
      )}

      <nav className="rlt-dock ios-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-border/70 xl:hidden pointer-events-auto" aria-label="Main navigation">
        <div className="rlt-dock-rail">
          {dockLink("/", "Home", Home)}
          {dockLink("/store", "Shop", ShoppingBag)}
          <button id="plan-trigger" type="button" className="rlt-plan-trigger" aria-label="Plan Trip"
            aria-haspopup="dialog" aria-expanded={isPlanOpen}
            onClick={() => { mediumImpact(); setIsPlanOpen(true); }}>
            <span className="rlt-token"><Compass size={26} strokeWidth={2} /></span>
            <span>Plan</span>
          </button>
          {dockLink("/forum", "Forum", MessageSquare)}
          {dockLink("/account", "Account", User)}
          {isAdmin && dockLink("/admin", "Admin", ShieldCheck)}
        </div>
      </nav>

      {isPlanOpen && (
        <Suspense fallback={null}>
          <MobileCommandSheet
            isOpen={isPlanOpen}
            onClose={() => setIsPlanOpen(false)}
            onNavigate={handleNavigate}
            cartCount={cartCount}
            settings={settingsRecords[0] || {}}
            context={pathname.startsWith("/store") ? "store" : pathname.startsWith("/forum") ? "forum" : "home"}
          />
        </Suspense>
      )}
    </div>
  );
}
