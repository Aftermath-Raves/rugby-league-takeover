import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { selectionChanged, lightImpact } from "@/lib/native/haptics";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft, ShieldCheck, User, ShoppingBag, MessageSquare, Shield,
  Sparkles, Plane, Trophy, Medal, ChevronRight, ChevronLeft, ChevronsUpDown,
  Ticket, Package, QrCode, ArrowUp,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isActiveMember, hasLapsed } from "@/lib/membership";
import { orderView } from "@/components/account/order-history";
import SupporterBackdrop from "@/components/account/SupporterBackdrop";

const FanHubTab = lazy(() => import("@/components/account/FanHubTab"));
const MembershipTab = lazy(() => import("@/components/account/MembershipTab"));
const AchievementsTab = lazy(() => import("@/components/account/AchievementsTab"));
const LeaderboardTab = lazy(() => import("@/components/account/LeaderboardTab"));
const ProfileTab = lazy(() => import("@/components/account/ProfileTab"));
const OrdersTab = lazy(() => import("@/components/account/OrdersTab"));
const PostsTab = lazy(() => import("@/components/account/PostsTab"));
const InterestTab = lazy(() => import("@/components/account/InterestTab"));
const SecurityTab = lazy(() => import("@/components/account/SecurityTab"));
const MembershipCard = lazy(() => import("@/components/membership/MembershipCard"));

function AccountTabFallback() {
  return (
    <div className="grid gap-3">
      <div className="h-10 animate-pulse border border-border/40 bg-muted/10" />
      <div className="h-28 animate-pulse border border-border/40 bg-muted/10" />
    </div>
  );
}

const sections = [
  { value: "fanhub", label: "Fan hub", icon: Sparkles, view: FanHubTab },
  { value: "membership", label: "Membership", icon: Ticket, view: MembershipTab },
  { value: "orders", label: "Orders", icon: Package, view: OrdersTab },
  { value: "interest", label: "Travel", icon: Plane, view: InterestTab },
  { value: "posts", label: "Posts", icon: MessageSquare, view: PostsTab },
  { value: "achievements", label: "Badges", icon: Medal, view: AchievementsTab },
  { value: "leaderboard", label: "Leaderboard", icon: Trophy, view: LeaderboardTab },
  { value: "profile", label: "Profile", icon: User, view: ProfileTab },
  { value: "security", label: "Security", icon: Shield, view: SecurityTab },
];

function SectionStepper({ current, selectSection }) {
  const index = sections.indexOf(current);
  const before = sections.at(index - 1);
  const after = sections[(index + 1) % sections.length];
  return (
    <div className="supporter-stepper">
      <button type="button" aria-label={`Previous section, ${before.label}`} title={before.label}
        onClick={() => selectSection(before.value)}>
        <ChevronLeft size={18} aria-hidden />
      </button>
      <button type="button" aria-label={`Next section, ${after.label}`} title={after.label}
        onClick={() => selectSection(after.value)}>
        <ChevronRight size={18} aria-hidden />
      </button>
    </div>
  );
}

// Once the section grid has gone above the phone viewport, keep the member
// pass and every destination in reach. The native picker supports large type.
function AccountDock({ menu, active, current, selectSection, onReturn }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!menu.current || !window.IntersectionObserver) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(menu.current);
    return () => observer.disconnect();
  }, [menu]);

  if (!visible) return null;
  return (
    <nav className="supporter-dock" aria-label="Quick navigation">
      <label>
        <current.icon size={17} aria-hidden />
        <span aria-hidden>{current.label}</span>
        <ChevronsUpDown size={16} aria-hidden />
        <select aria-label="Change account section" value={current.value}
          onChange={(event) => selectSection(event.target.value)}>
          {sections.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="button" onClick={onReturn}>
        {active ? <QrCode size={16} aria-hidden /> : <ArrowUp size={16} aria-hidden />}
        {active ? "Member card" : "Back to top"}
      </button>
    </nav>
  );
}

export default function Account() {
  const { user, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const current = sections.find(({ value }) => value === params.get("tab")) || sections[0];
  const Panel = current.view;
  const header = useRef(null);
  const menu = useRef(null);
  const intro = useRef(null);
  const reduced = useReducedMotion();
  const scrollBehavior = reduced ? "instant" : "smooth";
  // Keep in-progress edits through section switches, only for this account
  // page's lifetime. Never write profile drafts or passwords to storage.
  const profileDraft = useRef(null);
  const active = isActiveMember(user);
  const displayName = user?.full_name || user?.email?.split("@")[0] || "Supporter";
  const joined = new Date(user?.created_date || NaN);
  const selectSection = (tab) => {
    if (tab !== current.value) {
      selectionChanged();
      setParams({ tab }, { replace: true });
    }
    requestAnimationFrame(() => {
      header.current?.focus({ preventScroll: true });
      header.current?.scrollIntoView({ block: "nearest", behavior: scrollBehavior });
    });
  };
  const returnToCard = () => {
    lightImpact();
    const target = document.getElementById("supporter-pass") || intro.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: active ? "center" : "start", behavior: scrollBehavior });
  };

  // The panels and the summary use the same query keys and page sizes.
  const { data: orders } = useQuery({
    queryKey: ["myOrders", user?.email],
    queryFn: () => base44.entities.StoreOrder.filter({ user_email: user.email }, "-created_date", 100),
    staleTime: 30000,
    enabled: Boolean(user?.email),
  });

  const { data: posts } = useQuery({
    queryKey: ["myPosts", user?.email],
    queryFn: () => base44.entities.ForumPost.filter({ user_email: user.email }, "-created_date", 100),
    staleTime: 30000,
    enabled: Boolean(user?.email),
  });

  const { data: registrations } = useQuery({
    queryKey: ["myInterest", user?.email],
    queryFn: () => base44.entities.InterestRegistration.filter({ user_email: user.email }, "-created_date", 100),
    staleTime: 30000,
    enabled: Boolean(user?.email),
  });

  const counts = { orders: orders?.length, interest: registrations?.length, posts: posts?.length };
  const order = orders?.[0];

  return (
    <SupporterBackdrop>
      {(logo) => (
        <div className="takeover-account min-h-dvh">
          <nav aria-label="Site" ref={intro} tabIndex={-1} className="supporter-links">
            <Link to="/"><ArrowLeft size={16} /> Home</Link>
            <Link to="/store"><ShoppingBag size={16} /> Store</Link>
            <Link to="/forum"><MessageSquare size={16} /> Forum</Link>
          </nav>
          <div className={active ? "supporter-hero has-pass" : "supporter-hero"}>
            <div className="supporter-identity">
              <div className="flex min-w-0 items-center gap-4">
                <img src={user?.avatar_url || logo} alt="" className="supporter-portrait" />
                <div className="min-w-0">
                  <h1 className="supporter-label">My Takeover</h1>
                  <p className="supporter-name">{displayName}</p>
                  <p className="break-all text-sm text-slate-300">
                    {user?.email}
                    {Number.isFinite(joined.getTime()) && (
                      <span className="inline-block pl-1 text-xs text-slate-300">· Joined {joined.toLocaleDateString("en-AU", { month: "short", year: "numeric" })}</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="supporter-actions">
                <button type="button" onClick={() => selectSection("profile")}><User size={15} /> Edit profile</button>
                {!active && (
                  <button type="button" onClick={() => selectSection("membership")}>
                    <Ticket size={16} /> {hasLapsed(user) ? "Renew membership" : "Member perks"}
                  </button>
                )}
                {isAdmin && <Link to="/admin"><ShieldCheck size={16} /> Admin</Link>}
              </div>
            </div>
            {active && (
              <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-card/60" />}>
                <MembershipCard key={user.id} />
              </Suspense>
            )}
          </div>

          <div className="supporter-body">
            <nav ref={menu} className="supporter-menu" aria-label="Account sections">
              {sections.map(({ value, label, icon: Icon }) => (
                <button
                  type="button"
                  key={value}
                  aria-current={value === current.value ? "page" : undefined}
                  aria-controls="supporter-panel"
                  onClick={() => selectSection(value)}
                >
                  {value === current.value && (
                    <motion.i aria-hidden className="supporter-highlight"
                      layoutId={reduced ? undefined : "account-highlight"}
                      transition={{ type: "spring", stiffness: 430, damping: 36 }} />
                  )}
                  <Icon size={17} aria-hidden />
                  {label}
                  {counts[value] > 0 && <span>{counts[value] === 100 ? "100+" : counts[value]}</span>}
                </button>
              ))}
            </nav>
            <section className="supporter-panel" id="supporter-panel" aria-labelledby="supporter-heading">
              <div className="supporter-section-head">
                <h2 id="supporter-heading" ref={header} tabIndex={-1}>
                  <current.icon size={20} aria-hidden />
                  {current.label}
                </h2>
                <SectionStepper current={current} selectSection={selectSection} />
              </div>
              <div key={current.value} className="supporter-section-body">
                {current.value === "fanhub" && (
                  <div className="supporter-shortcuts">
                    {order && (
                      <button onClick={() => selectSection("orders")} type="button">
                        <Package size={16} />
                        <span>Latest order · <strong className="capitalize">{orderView(order).label || order.status?.replaceAll("_", " ") || "View"}</strong></span>
                        <ChevronRight size={16} />
                      </button>
                    )}
                    {registrations?.length > 0 ? (
                      <button onClick={() => selectSection("interest")} type="button">
                        <Plane size={16} /> Travel registrations <ChevronRight size={16} />
                      </button>
                    ) : (
                      <Link to="/#travel"><Plane size={16} /> Explore Vegas packages <ChevronRight size={16} /></Link>
                    )}
                  </div>
                )}
                <Suspense fallback={<AccountTabFallback />}>
                  {current.value === "profile" ? <ProfileTab key={user?.id} draftRef={profileDraft} /> : <Panel />}
                </Suspense>
              </div>
            </section>
          </div>
          <AccountDock menu={menu} active={active} current={current} selectSection={selectSection} onReturn={returnToCard} />
        </div>
      )}
    </SupporterBackdrop>
  );
}
