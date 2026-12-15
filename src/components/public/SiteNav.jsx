import React, { lazy, Suspense, useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Search, ArrowUpRight, MapPin, Package, Ticket, Bookmark, Vibrate, Compass, Home, Newspaper, CalendarDays, Plane, MessageSquare, Images, CircleHelp, Users, Trophy, Repeat2, User as UserIcon, ShieldCheck, LogOut, ShoppingBag } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, useReducedMotion } from "framer-motion";
import { feedbackEnabled, setFeedbackEnabled, supportsFeedback, selectionChanged } from "@/lib/native/haptics";
import "./navigation.css";
import "./dock.css";
import { jumpTo, scrollToAnchor } from "@/lib/scroll-to-anchor";
import { sizedImage, LOGO_WIDTH } from "@/lib/storage-image";

const logoUrl = "/icons/icon-192.png";
const NotificationBell = lazy(() => import("@/components/NotificationBell"));

const mainLinks = [
  { label: "Home", href: "/", icon: Home },
  { label: "Events", href: "/#events", icon: CalendarDays },
  { label: "Travel", href: "/#travel", icon: Plane },
  { label: "Shop", href: "/store", icon: ShoppingBag },
  { label: "Fan forum", href: "/forum", icon: MessageSquare },
  { label: "News", href: "/news", icon: Newspaper },
];

const exploreLinks = [
  { label: "Match schedule", href: "/#matchups", icon: Trophy },
  { label: "Gallery", href: "/gallery", icon: Images },
  { label: "Swap board", href: "/swap", icon: Repeat2 },
  { label: "FAQs", href: "/faq", icon: CircleHelp },
  { label: "Shipping", href: "/shipping", icon: Package, terms: "delivery shop" },
  { label: "About us", href: "/#about", icon: Users },
];
const links = [...mainLinks, ...exploreLinks];
const shortcuts = [
  { label: "Register interest", href: "/#travel-registration", icon: Ticket, terms: "travel tickets event" },
  { label: "Find nearby fans", href: "/forum?view=tools&tool=seats", icon: MapPin, terms: "stadium seat map" },
  { label: "Footy tipping", href: "/forum?view=tools", icon: Trophy },
  { label: "Saved posts", href: "/forum?view=saved", icon: Bookmark, terms: "forum bookmarks" },
  { label: "My orders", href: "/account?tab=orders", icon: Package, terms: "store shop merch" },
  { label: "My registrations", href: "/account?tab=interest", icon: Ticket, terms: "travel events" },
];
const groups = [
  ["Takeover", mainLinks],
  ["Explore Vegas", exploreLinks],
  ["Shortcuts", shortcuts],
];

function FeedbackSwitch() {
  const [enabled, setEnabled] = useState(feedbackEnabled);
  if (!supportsFeedback()) return null;
  return (
    <button className="rlt-feedback" type="button" role="switch" aria-checked={enabled}
      onClick={() => { setFeedbackEnabled(!enabled); setEnabled(!enabled); if (!enabled) selectionChanged(); }}>
      <Vibrate size={18} /> Haptics <span aria-hidden="true" />
    </button>
  );
}

function DestinationMenu({ linkProps }) {
  const [query, setQuery] = useState("");
  const destinations = useRef(null);
  const words = query.toLowerCase().trim().split(/\s+/);
  const matches = groups.map(([name, entries]) => [name, entries.filter(({ label, terms, href }) =>
    words.every(word => [label, terms, href].join(" ").toLowerCase().includes(word)))])
    .filter(([, entries]) => entries.length);

  const move = (event) => {
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
    const results = Array.from(destinations.current.querySelectorAll("a"));
    if (!results.length) return;
    const index = results.indexOf(event.target);
    if (event.key === "Enter") {
      if (event.target.tagName === "INPUT") {
        event.preventDefault();
        // The same keydown must not reach the window's cancel-on-key listener
        // that the anchor jump installs when we activate this result.
        event.stopPropagation();
        results[0].click();
      }
      return;
    }
    event.preventDefault();
    const next = index < 0 ? (event.key === "ArrowDown" ? 0 : results.length - 1)
      : (index + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
    results[next].focus();
  };

  return (
    <div className="rlt-search" onKeyDown={move}>
      <label>
        <Search size={20} />
        <input type="search" aria-label="Search destinations" placeholder="Search pages, seats, orders…" autoComplete="off"
          value={query} onChange={(event) => { setQuery(event.target.value); destinations.current.scrollTop = 0; }} />
      </label>
      <nav ref={destinations} aria-label="All destinations">
        {matches.map(([name, entries]) => (
          <section key={name}>
            <h3>{name}</h3>
            <div>{entries.map(({ href, label, icon: Icon }) => (
              <Link key={href} {...linkProps(href)}><Icon size={18} />{label}<ArrowUpRight size={15} /></Link>
            ))}</div>
          </section>
        ))}
        {!matches.length && <p role="status" className="py-8 text-center">No matches. Try “events” or “seats”.</p>}
      </nav>
    </div>
  );
}

const initials = (user) => {
  const source = user?.full_name || user?.email || "?";
  return source.trim().slice(0, 2).toUpperCase();
};

export default function SiteNav({ settings = {}, settingsLoading = false }) {
  const { isAuthenticated, isAdmin, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState("");
  const reduceMotion = useReducedMotion();
  const returnFocus = useRef(null);
  const exploreRef = useRef(null);
  const scrollYRef = useRef(0);
  const wasDrawerOpenRef = useRef(false);
  const [scrolled, setScrolled] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const location = useLocation();
  const navigateTo = useNavigate();
  const logo = sizedImage(settings.site_logo_url, LOGO_WIDTH) || (!settingsLoading ? logoUrl : "");

  const [activeHash, setActiveHash] = useState("");

  /* Scroll-to-hash helper — handles both same-page and cross-page anchor links.
     Delegates the actual scroll to the shared scrollToAnchor helper, which is
     robust against the home page's lazy-loaded sections reflowing mid-scroll
     (a plain smooth scrollIntoView lands on the wrong section — see the helper). */
  const scrollToHash = (href, e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (href === "/" && location.pathname === "/") {
      setActiveHash("");
      requestAnimationFrame(() => jumpTo(0));
      return;
    }
    if (!href.startsWith("/#")) return;
    e.preventDefault();
    const hash = href.substring(1); // e.g. "#events"
    setActiveHash(hash);

    if (location.pathname !== "/") {
      // Land on home first; scrollToAnchor polls until the section mounts.
      navigateTo("/");
    }
    scrollToAnchor(hash, hash === "#travel-registration" ? { prescroll: "#travel" } : undefined);
  };

  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      setScrolled(window.scrollY > 20);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (location.pathname !== "/") {
      setActiveHash("");
      return undefined;
    }

    const homeLinkAnchors = links
      .filter((link) => link.href.startsWith("/#"))
      .map((link) => ({ ...link, hash: link.href.substring(1) }));
    let ticking = false;

    const handleScrollSpy = () => {
      ticking = false;
      const scrollPos = 160;
      let active = "";
      for (const link of homeLinkAnchors) {
        const el = document.querySelector(link.hash);
        if (el) {
          const { top, bottom } = el.getBoundingClientRect();
          if (scrollPos >= top && scrollPos < bottom) {
            active = link.hash;
          }
        }
      }
      setActiveHash(active);
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(handleScrollSpy);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    handleScrollSpy();
    return () => window.removeEventListener("scroll", onScroll);
  }, [location.pathname]);

  // Sync cart count reactively
  useEffect(() => {
    const readFromStorage = () => {
      try {
        const stored = localStorage.getItem("rlt_cart");
        const items = stored ? JSON.parse(stored) : [];
        setCartCount(items.reduce((sum, item) => sum + item.quantity, 0));
      } catch {
        setCartCount(0);
      }
    };
    const onCartChanged = (e) => {
      // Prefer event detail (written before localStorage in some race scenarios)
      if (e?.detail && typeof e.detail.count === "number") {
        setCartCount(e.detail.count);
      } else {
        setTimeout(readFromStorage, 0);
      }
    };
    readFromStorage();
    window.addEventListener("rlt_cart_changed", onCartChanged);
    window.addEventListener("storage", readFromStorage);
    return () => {
      window.removeEventListener("rlt_cart_changed", onCartChanged);
      window.removeEventListener("storage", readFromStorage);
    };
  }, []);

  // Lock the page behind the mobile drawer, including iOS Safari.
  useEffect(() => {
    const unlockBody = () => {
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = "";
      document.body.style.overflow = "";
    };

    if (open) {
      wasDrawerOpenRef.current = true;
      scrollYRef.current = window.scrollY;
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollYRef.current}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
      return unlockBody;
    }

    if (wasDrawerOpenRef.current) {
      wasDrawerOpenRef.current = false;
      unlockBody();
      jumpTo(scrollYRef.current); // instant, not a glide from the top
    }

    return undefined;
  }, [open]);

  useEffect(() => {
    const shortcut = (event) => {
      if (event.defaultPrevented || event.repeat || event.key.toLowerCase() !== "k" ||
          !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (!open && (event.target.closest?.("input, textarea, select, [contenteditable]") ||
          document.querySelector('[role="dialog"],[role="alertdialog"]'))) return;
      event.preventDefault();
      if (!open) returnFocus.current = document.activeElement;
      setOpen(!open);
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);

  const isLinkActive = (href) => {
    if (href.includes("?")) return location.pathname + location.search === href;
    if (href.startsWith("/#")) return location.pathname === "/" && activeHash === href.slice(1);
    return !shortcuts.some(({ href: path }) => path === location.pathname + location.search) &&
      location.pathname === href && !(href === "/" && activeHash);
  };

  const accountArea = !isAuthenticated ? (
    <div className="hidden items-center gap-3 md:flex">
      <Link className="rlt-login" to="/login">Log in</Link>
      <Link className="rlt-signup" to="/register">Sign up</Link>
    </div>
  ) : (
      <div className="hidden md:block">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="Open account menu"
              className="group flex items-center gap-2 rounded-xl border border-border bg-secondary/40 px-2.5 py-1.5 transition-all duration-300 hover:border-primary hover:shadow-[0_0_12px_rgba(249,115,22,0.2)]"
            >
              <div className="h-7 w-7 rounded-none border border-border/60 overflow-hidden flex items-center justify-center bg-muted transition-all duration-300 group-hover:border-primary/50 group-hover:scale-105 shrink-0">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.full_name || user.email} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-[10px] font-mono font-bold text-primary">{initials(user)}</span>
                )}
              </div>
              <span className="hidden text-[10px] font-bold uppercase tracking-wider text-slate-300 group-hover:text-foreground transition-colors xl:inline">Account</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[250] w-56 rounded-xl bg-background/95 border-border cmd-glass shadow-2xl p-1">
            <DropdownMenuLabel className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-300 px-3.5 py-3">
              {user?.full_name || user?.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem asChild className="rounded-none hover:bg-secondary/80 text-[10px] uppercase font-bold tracking-wider py-3 px-3.5 cursor-pointer text-slate-300 hover:text-foreground">
              <Link to="/account"><UserIcon className="mr-2.5 h-4 w-4 text-primary" /> My Account</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="rounded-none hover:bg-secondary/80 text-[10px] uppercase font-bold tracking-wider py-3 px-3.5 cursor-pointer text-slate-300 hover:text-foreground">
              <Link to="/store"><ShoppingBag className="mr-2.5 h-4 w-4 text-accent" /> Shop merch</Link>
            </DropdownMenuItem>
            {isAdmin && (
              <DropdownMenuItem asChild className="rounded-none hover:bg-secondary/80 text-[10px] uppercase font-bold tracking-wider py-3 px-3.5 cursor-pointer text-slate-300 hover:text-foreground">
                <Link to="/admin"><ShieldCheck className="mr-2.5 h-4 w-4 text-emerald-400" /> Admin dashboard</Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem onClick={() => base44.auth.logout("/")} className="rounded-none hover:bg-secondary/80 text-[10px] uppercase font-bold tracking-wider py-3 px-3.5 cursor-pointer text-destructive hover:text-destructive">
              <LogOut className="mr-2.5 h-4 w-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );

  const prefetchRoute = (href) => {
    try {
      if (href === "/store") import("@/pages/Store");
      else if (href === "/forum") import("@/pages/Forum");
      else if (href === "/news") import("@/pages/News");
      else if (href === "/admin") import("@/pages/Admin");
      else if (href === "/account") import("@/pages/Account");
      else if (href === "/login") import("@/pages/Login");
      else if (href === "/register") import("@/pages/Register");
    } catch {}
  };

  const linkProps = (href) => ({
    to: href,
    "aria-current": isLinkActive(href) ? "page" : undefined,
    onClick: (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      selectionChanged();
      scrollToHash(href, event);
      setOpen(false);
    },
    onMouseEnter: () => prefetchRoute(href),
    onTouchStart: () => prefetchRoute(href),
  });

  const highlighted = preview || mainLinks.find(({ href }) => isLinkActive(href) ||
    (href !== "/" && location.pathname === href))?.href || "explore";
  const highlight = (key) => highlighted === key && (
    <motion.span className="rlt-nav-glide" aria-hidden="true" layoutId="header-glide"
      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36 }} />
  );

  return (
    <header className={`rlt-header fixed top-0 left-0 right-0 z-[200] ${scrolled ? "is-scrolled" : ""}`}>
      <div className="rlt-header-inner">
        <Link className="rlt-wordmark" to="/" onClick={(event) => scrollToHash("/", event)} aria-label="Rugby League Takeover home">
          {logo && <img src={logo} alt="" decoding="async" fetchPriority="high"
            onError={(e) => { if (e.currentTarget.getAttribute("src") !== logoUrl) e.currentTarget.src = logoUrl; }} />}
          <span>Rugby League <b>Takeover</b></span>
        </Link>
        <nav className="rlt-main-links hidden xl:flex" aria-label="Site navigation"
          onPointerLeave={() => setPreview("")} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPreview(""); }}>
          {mainLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} {...linkProps(href)} onPointerEnter={event => { if (event.pointerType === "mouse") setPreview(href); }} onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setPreview(href); }}>
              {highlight(href)}<Icon size={17} />{label}
            </Link>
          ))}
          <button className="rlt-explore" ref={exploreRef} type="button" aria-haspopup="dialog" aria-expanded={open}
            aria-keyshortcuts="Control+k Meta+k" onPointerEnter={event => { if (event.pointerType === "mouse") setPreview("explore"); }} onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setPreview("explore"); }}
            onClick={() => { returnFocus.current = exploreRef.current; selectionChanged(); setOpen(true); }}>
            {highlight("explore")}<Search size={17} /> Explore <kbd>{navigator.platform?.includes("Mac") ? "⌘K" : "Ctrl K"}</kbd>
          </button>
        </nav>

        <div className="rlt-header-actions" onClick={event => { if (event.target.closest("a,button") && event.currentTarget.contains(event.target)) selectionChanged(); }}>
          {isAdmin && <Link className="rlt-control hidden md:flex" to="/admin" aria-label="Admin dashboard" title="Admin dashboard"><ShieldCheck size={20} className="text-emerald-300" /></Link>}
          <div id="rlt-film-control" className="empty:hidden" />
          {isAuthenticated && (
            <Suspense fallback={<div className="h-11 w-11" aria-hidden="true" />}>
              <NotificationBell />
            </Suspense>
          )}
          <Link to="/store?cart=open" className="rlt-control relative flex" aria-label="View shopping cart">
            <ShoppingBag size={19} />
            {cartCount > 0 && <span className="rlt-cart-count">{cartCount > 99 ? "99+" : cartCount}</span>}
          </Link>
          {accountArea}
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger className="rlt-control rlt-menu-trigger flex xl:hidden" aria-label="Open menu"><Menu size={22} /></Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="rlt-menu-backdrop fixed inset-0 z-[240] bg-black/70" />
              <Dialog.Content className="rlt-menu" aria-describedby={undefined}
                onOpenAutoFocus={event => {
                  event.preventDefault();
                  event.currentTarget.querySelector(window.matchMedia("(pointer: fine)").matches ? "input" : "button").focus();
                }}
                onCloseAutoFocus={event => {
                  if (returnFocus.current?.isConnected && returnFocus.current !== document.body) {
                    event.preventDefault();
                    returnFocus.current.focus({ preventScroll: true });
                  }
                  returnFocus.current = null;
                  setPreview("");
                }}>
                <div className="flex items-center justify-between">
                  <Dialog.Title className="rlt-menu-title"><Compass size={26} /> Explore Takeover</Dialog.Title>
                  <Dialog.Close className="rlt-control flex" aria-label="Close menu"><X size={20} /></Dialog.Close>
                </div>
                <div className="rlt-menu-account">
                  {isAuthenticated ? (
                    <>
                      <Link {...linkProps("/account")} className="flex items-center gap-2 truncate font-semibold">
                        <UserIcon className="text-accent" size={18} />
                        <span className="truncate">{user?.full_name || "My account"}</span>
                      </Link>
                      {isAdmin && <Link {...linkProps("/admin")} className="text-emerald-300">Admin</Link>}
                    </>
                  ) : (
                    <>
                      <Link className="rlt-login" {...linkProps("/login")}>Log in</Link>
                      <Link className="rlt-signup" {...linkProps("/register")}>Sign up</Link>
                    </>
                  )}
                </div>
                <DestinationMenu linkProps={linkProps} />
                <div className="rlt-menu-bottom">
                  <FeedbackSwitch />
                {isAuthenticated && (
                  <button className="flex min-h-11 items-center gap-2 text-sm font-semibold text-red-300"
                    onClick={() => { setOpen(false); base44.auth.logout("/"); }}><LogOut size={16} /> Log out</button>
                )}
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
