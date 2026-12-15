import React, { useCallback, useEffect, useRef, useState } from "react";
import { lightImpact, mediumImpact, errorImpact, successImpact } from "@/lib/native/haptics";
import { TicketFoil } from "@/components/account/SupporterBackdrop";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import QRCode from "qrcode";
import { RefreshCw, ShieldCheck, AlertTriangle, Wallet, Loader2, Maximize2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "@/components/ui/use-toast";
import MemberPerks from "@/components/membership/MemberPerks";
import {
  isActiveMember, hasLapsed, formatMembershipDate, membershipStatusLine, isExpiringSoon,
} from "@/lib/membership";

// Refresh a little before the server's 15-minute token TTL so the code on
// screen is never the one that just died in someone's hand at the bar.
const REFRESH_MS = 12 * 60 * 1000;

export default function MembershipCard({ compact = false, showPerks = true }) {
  const { user, isAuthenticated } = useAuth();
  const [card, setCard] = useState(null);
  const [qr, setQr] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  const active = isActiveMember(user);

  const loadCard = useCallback(async (silent = false, manual = false) => {
    if (!isAuthenticated) return;
    const request = ++requestRef.current;
    const requestedAt = Date.now();
    if (!silent) setLoading(true);
    try {
      const { data } = await base44.functions.invoke("membershipCard", { action: "issue" });
      if (request !== requestRef.current) return;
      if (!data?.token || !(Number(data.expires_in) > 0)) throw new Error("Please refresh your code.");
      // The QR carries a URL to the bar scanner page, not a bare token: staff
      // either scan it inside /scan, or with any phone camera and land straight
      // on a pass/fail screen.
      const verifyUrl = `${window.location.origin}/scan?t=${encodeURIComponent(data.token)}`;
      const svg = await QRCode.toString(verifyUrl, {
        type: "svg",
        margin: 4,
        errorCorrectionLevel: "M",
        color: { dark: "#0b0b0f", light: "#ffffff" },
      });
      if (request !== requestRef.current) return;
      setCard({ member: data.member, expiresAt: requestedAt + Number(data.expires_in) * 1000 });
      setError("");
      setQr(svg);
      if (manual) successImpact();
    } catch (err) {
      if (request !== requestRef.current) return;
      if (manual) errorImpact();
      // A network dip during a background refresh shouldn't take away a
      // still-valid code. Its expiry timer continues to enforce the deadline.
      if (!silent || err?.data?.code === "not_a_member") setQr("");
      // A member whose term lapsed between page load and this call gets the
      // honest reason rather than a broken card.
      setError(err?.data?.code === "not_a_member"
        ? "Your membership isn't active right now."
        : err?.message || "Couldn't load your card.");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!active) return undefined;
    loadCard();
    const timer = setInterval(() => loadCard(true), REFRESH_MS);
    // Coming back to a backgrounded phone at the door must not show a code
    // that expired while it was in a pocket.
    const onVisible = () => { if (!document.hidden) loadCard(true); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      requestRef.current += 1;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, loadCard]);

  // Don't present an expired image after a phone sleeps or loses connectivity.
  useEffect(() => {
    if (!card?.expiresAt || !qr) return undefined;
    const expire = () => {
      if (Date.now() >= card.expiresAt) {
        setQr("");
        setError("Code expired. Refresh to get a new one.");
      }
    };
    const expiryTimer = setTimeout(expire, Math.max(0, card.expiresAt - Date.now()));
    document.addEventListener("visibilitychange", expire);
    return () => {
      clearTimeout(expiryTimer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [card, qr]);

  if (!isAuthenticated) return null;

  if (!active) {
    const lapsed = hasLapsed(user);
    return (
      <div className="supporter-pass p-5 text-center">
        <TicketFoil />
        <ShieldCheck className="mx-auto h-8 w-8 text-accent" />
        <p className="mt-2 font-display text-base uppercase tracking-wide text-foreground">
          {lapsed ? "Membership expired" : "Not a member yet"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {lapsed
            ? `Your membership ran out on ${formatMembershipDate(user?.membership_expires_at)}. Renew to get your card back.`
            : "RLT members get a digital card for bar discounts, a forum badge and member-only perks."}
        </p>
        <Link
          to="/store"
          className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 border border-primary bg-primary px-5 text-[11px] font-bold uppercase tracking-[0.2em] text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {lapsed ? "Renew membership" : "Become a member"}
        </Link>
      </div>
    );
  }

  const memberName = card?.member?.name || user?.full_name || "RLT Member";
  const number = card?.member?.number || user?.membership_number || "—";
  const expiry = formatMembershipDate(card?.member?.expires_at || user?.membership_expires_at);

  return (
    <div className="grid min-w-0 gap-2">
      <section id="supporter-pass" tabIndex={-1} className="supporter-pass" aria-label="Member card">
        <TicketFoil />
        <div className="supporter-stub" aria-hidden="true">
          <span>Rugby League Takeover</span>
          <span>Las Vegas</span>
        </div>
        <div className="supporter-pass-row">
          {qr ? (
            <Dialog>
              <DialogTrigger asChild>
                <button type="button" className="supporter-qr" onClick={mediumImpact} aria-label="Enlarge member QR code">
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: qr }} />
                  <span><Maximize2 size={13} /> Enlarge</span>
                </button>
              </DialogTrigger>
              <DialogContent className="supporter-enlarged w-[92vw] max-w-md text-center">
                <DialogTitle>Member card</DialogTitle>
                <div className="mx-auto w-full max-w-[58dvh] bg-white" aria-hidden="true" dangerouslySetInnerHTML={{ __html: qr }} />
                <DialogDescription>
                  <strong className="block text-lg text-foreground">{number}</strong>
                  Show this live code to staff for your member discounts.
                </DialogDescription>
              </DialogContent>
            </Dialog>
          ) : (
            <div role="status" className="supporter-qr flex items-center justify-center text-slate-700">
              {error && !loading ? <AlertTriangle size={30} /> : <Loader2 className="animate-spin" />}
              <span className="sr-only">{error && !loading ? "Code unavailable" : "Loading code"}</span>
            </div>
          )}
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
              <ShieldCheck size={16} /> Member card
            </h2>
            <p className="supporter-pass-name mt-1 font-display uppercase text-foreground">{memberName}</p>
            <p className="supporter-pass-number font-mono text-sm font-bold">{number}</p>
            <p className="mt-1 text-xs text-slate-300">Valid until {expiry}</p>
            {!compact && <p className="mt-1 hidden text-xs text-slate-300 sm:block">
              Member since {formatMembershipDate(card?.member?.started_at || user?.membership_started_at)}
            </p>}
            <button
              type="button"
              onClick={() => loadCard(false, true)}
              disabled={loading}
              className="supporter-refresh inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold hover:text-accent disabled:opacity-60"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              Refresh code
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mb-2 text-sm text-red-200">{error}</p>}
        {isExpiringSoon(user) && <p className="mb-2 text-sm text-amber-200">{membershipStatusLine(user)}</p>}
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          <WalletButtons onUnavailable={() => toast({
            title: "Wallet unavailable",
            description: "Open your member card here to show the live code.",
          })} />
        </div>
        <p className="border-t border-dashed border-white/20 pt-2 text-xs text-slate-300">
          Show the live code at the bar. Screenshots expire.
        </p>
      </section>
      {/* Perks the admin has set (Admin → Store → Member Perks), right under
          the card so members see what to ask for when they show it. */}
      {showPerks && <MemberPerks />}
    </div>
  );
}

// The wallet buttons appear only when the backend reports the passes are
// provisioned. Rendering a dead "Add to Apple Wallet" button would be a
// promise the app can't keep.
function WalletButtons({ onUnavailable }) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let cancelled = false;
    base44.functions
      .invoke("membershipPass", { action: "status" })
      .then(({ data }) => { if (!cancelled) setStatus(data); })
      .catch(() => { if (!cancelled) setStatus({ apple: false, google: false }); });
    return () => { cancelled = true; };
  }, []);

  const open = async (wallet) => {
    lightImpact();
    try {
      const { data } = await base44.functions.invoke("membershipPass", { action: "issue", wallet });
      if (data?.url) window.open(data.url, "_blank", "noopener");
      else onUnavailable?.();
    } catch {
      onUnavailable?.();
    }
  };

  if (!status?.apple && !status?.google) return null;
  return (
    <>
      {status.apple && (
        <button
          type="button"
          onClick={() => open("apple")}
          className="flex min-h-11 items-center gap-1.5 border border-border/50 bg-black px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white transition-colors hover:border-white/40"
        >
          <Wallet className="h-3 w-3" /> Apple Wallet
        </button>
      )}
      {status.google && (
        <button
          type="button"
          onClick={() => open("google")}
          className="flex min-h-11 items-center gap-1.5 border border-border/50 bg-black/30 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-200 transition-colors hover:border-white/40"
        >
          <Wallet className="h-3 w-3" /> Google Wallet
        </button>
      )}
    </>
  );
}
