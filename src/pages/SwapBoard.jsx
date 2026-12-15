import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import {
  Shirt, Search, Repeat, MessageSquare, Plus, X, Loader2, Sparkles,
  CheckCircle2, ArrowLeftRight, Trash2, Handshake,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { useAuth } from "@/lib/AuthContext";
import { useFormDraft } from "@/hooks/use-form-draft";
import { findMatches } from "@/lib/swap-match";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import MediaAttach from "@/components/forum/MediaAttach";
import { CommunityPhoto } from "@/components/forum/ForumMedia";
import { successImpact, errorImpact, selectionChanged, warningImpact, lightImpact } from "@/lib/native/haptics";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { filterListings } from "@/components/forum/feed/discovery";
import "@/components/forum/community.css";

const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "Kids"];
const CONDITIONS = ["New with tags", "Excellent", "Good", "Well-loved"];

const splitTeams = (raw) =>
  String(raw ?? "")
    .split(",")
    .map((team) => team.trim())
    .filter(Boolean)
    .slice(0, 6);

/* ── Listing card ── */
function ListingCard({ listing, onWithdraw, onConfirm, busy }) {
  const wants = Array.isArray(listing.want_teams) ? listing.want_teams : [];
  const wantSizes = Array.isArray(listing.want_sizes) ? listing.want_sizes : [];
  const completed = listing.status === "completed";

  return (
    <article className="swap-listing flex min-w-0 flex-col overflow-hidden">
      <div className="swap-photo relative flex h-48 items-center justify-center overflow-hidden border-b border-white/10">
        <Shirt aria-hidden="true" className="h-16 w-16 text-accent/50" />
        {listing.image_url && (
          <CommunityPhoto key={listing.image_url} url={listing.image_url} jersey alt={listing.have_team + " jersey"} />
        )}
        {completed && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 border border-emerald-500/40 bg-background/95 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <CheckCircle2 className="h-3 w-3" /> Swapped
          </span>
        )}
        {listing.is_me && !completed && (
          <span className="absolute left-2 top-2 border border-primary/40 bg-background/95 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-primary">
            Your listing
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-muted-foreground">On offer</p>
          <h3 className="mt-1 break-words text-xl font-bold text-foreground">
            {listing.have_team}
            {listing.have_size ? <span className="ml-1.5 text-muted-foreground">· {listing.have_size}</span> : null}
          </h3>
          {listing.have_condition && (
            <p className="text-sm text-muted-foreground">{listing.have_condition}</p>
          )}
        </div>

        <div className="border-t border-dashed border-white/20 pt-3">
          <p className="text-xs font-bold uppercase tracking-widest text-accent">In return</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-sm">
            {wants.length ? wants.map((team, i) => (
              <span key={i} className="rounded-md border border-accent/20 bg-accent/10 px-2 py-1">{team}</span>
            )) : <span>Open to offers</span>}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{wantSizes.length ? "Sizes · " + wantSizes.join(" / ") : "Any size"}</p>
        </div>

        {listing.have_description && (
          <p className="text-sm leading-relaxed text-muted-foreground">{listing.have_description}</p>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-border/30 pt-2 text-xs text-muted-foreground">
          <span className="truncate">
            {listing.display_name}
            {Number(listing.swap_count) > 0 && (
              <span className="ml-1 text-emerald-400">· {Number(listing.swap_count)} swap{Number(listing.swap_count) === 1 ? "" : "s"}</span>
            )}
          </span>
          <span className="shrink-0">{listing.created_date ? formatDistanceToNow(new Date(listing.created_date), { addSuffix: true }) : ""}</span>
        </div>

        {!completed && (
          <div className="flex flex-wrap gap-2">
            {listing.thread_id && (
              <Link
                to={`/forum?thread=${listing.thread_id}`}
                className="flex min-h-11 min-w-fit flex-1 rounded-lg px-2 items-center justify-center gap-1.5 border border-border/50 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Discuss
              </Link>
            )}
            {listing.is_me ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => { warningImpact(); onWithdraw(listing); }}
                aria-label="Withdraw listing"
                className="flex h-11 w-11 rounded-lg items-center justify-center border border-border/50 text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => onConfirm(listing)}
                className="flex min-h-11 min-w-fit flex-1 rounded-lg px-2 items-center justify-center gap-1.5 border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                <Handshake className="h-3.5 w-3.5" /> We swapped
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/* ── Create listing form ── */
const EMPTY_LISTING = {
  haveTeam: "", haveSize: "", haveCondition: "", description: "",
  imageUrl: "", wantTeamsRaw: "", wantSizes: [],
};

function CreateListingForm({ onClose, onCreated }) {
  // Saved as it is typed, so switching apps (to grab a photo or a team name)
  // and coming back never loses the listing, even if the OS killed the page.
  const [form, setForm, discardForm] = useFormDraft("swap:new", EMPTY_LISTING);
  const { haveTeam, haveSize, haveCondition, description, imageUrl, wantTeamsRaw, wantSizes } = form;
  const setField = (field) => (value) =>
    setForm((current) => ({
      ...current,
      [field]: typeof value === "function" ? value(current[field]) : value,
    }));
  const setHaveTeam = setField("haveTeam");
  const setHaveSize = setField("haveSize");
  const setHaveCondition = setField("haveCondition");
  const setDescription = setField("description");
  const setImageUrl = setField("imageUrl");
  const setWantTeamsRaw = setField("wantTeamsRaw");
  const setWantSizes = setField("wantSizes");
  const [submitting, setSubmitting] = useState(false);

  const toggleWantSize = (size) =>
    setWantSizes((current) => (current.includes(size) ? current.filter((s) => s !== size) : [...current, size]));

  const submit = async (event) => {
    event.preventDefault();
    if (!haveTeam.trim() || submitting) return;
    setSubmitting(true);
    try {
      const wantTeams = splitTeams(wantTeamsRaw);
      // The negotiation thread first, through the forum's own front door —
      // its rate limits, ban checks and profanity rules all apply.
      const wantLine = wantTeams.length ? `wanting ${wantTeams.join(", ")}` : "open to offers";
      const threadResponse = await base44.functions.invoke("submitForumPost", {
        title: `SWAP: ${haveTeam.trim()}${haveSize ? ` (${haveSize})` : ""} — ${wantLine}`.slice(0, 120),
        body: [
          `Listed on the Swap Board.`,
          ``,
          `HAVE: ${haveTeam.trim()}${haveSize ? `, size ${haveSize}` : ""}${haveCondition ? `, ${haveCondition.toLowerCase()}` : ""}`,
          `WANT: ${wantTeams.length ? wantTeams.join(", ") : "open to offers"}${wantSizes.length ? ` (${wantSizes.join("/")})` : ""}`,
          description.trim() ? `` : null,
          description.trim() || null,
          ``,
          `Reply here to sort out the swap — swap only, no cash. Post to each other directly; never share your address publicly.`,
        ].filter((line) => line !== null).join("\n"),
        category: "JerseySwap",
        media_url: imageUrl || "",
      });

      const response = await base44.functions.invoke("swapBoard", {
        action: "create",
        haveTeam: haveTeam.trim(),
        haveSize,
        haveCondition,
        haveDescription: description.trim(),
        imageUrl,
        wantTeams,
        wantSizes,
        threadId: threadResponse?.data?.id || "",
      });
      if (!response?.data?.ok) throw new Error(response?.data?.error || "Could not create the listing");

      successImpact();
      toast({ title: "Listing live! 🏉", description: "Your jersey is on the board and its forum thread is open." });
      discardForm();
      onCreated();
      onClose();
    } catch (error) {
      errorImpact();
      const payload = error?.response?.data || error?.data || {};
      toast({
        title: "Couldn't create the listing",
        description: payload.error || error?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="swap-form space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground">
          <Plus className="h-4 w-4 text-primary" /> List a jersey
        </p>
        <button type="button" disabled={submitting} onClick={onClose} aria-label="Close and keep draft" className="touch-target flex items-center justify-center text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>

      <label className="block">
        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">What jersey do you have?</span>
        <Input value={haveTeam} onChange={(e) => setHaveTeam(e.target.value)} maxLength={48} placeholder="e.g. Canterbury Bulldogs 2024 home" required className="h-11 rounded-none border-border/40" />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Size</span>
          <select value={haveSize} onChange={(e) => setHaveSize(e.target.value)} className="h-11 w-full rounded-none border border-border/40 bg-background px-3 text-sm">
            <option value="">Not sure</option>
            {SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Condition</span>
          <select value={haveCondition} onChange={(e) => setHaveCondition(e.target.value)} className="h-11 w-full rounded-none border border-border/40 bg-background px-3 text-sm">
            <option value="">Pick one</option>
            {CONDITIONS.map((condition) => <option key={condition} value={condition}>{condition}</option>)}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Photo</span>
        <MediaAttach value={imageUrl} onChange={setImageUrl} />
      </label>

      <label className="block">
        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Teams you want (up to six, separated by commas)</span>
        <Input value={wantTeamsRaw} onChange={(e) => setWantTeamsRaw(e.target.value)} maxLength={200} placeholder="e.g. Leeds Rhinos, Wigan, any Super League" className="h-11 rounded-none border-border/40" />
        <span className="text-xs text-muted-foreground">Leave blank if you’re open to offers.</span>
      </label>

      <div>
        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sizes you'd take (none = any)</span>
        <div className="flex flex-wrap gap-1.5">
          {SIZES.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => { selectionChanged(); toggleWantSize(size); }}
              aria-pressed={wantSizes.includes(size)}
              className={`min-h-11 min-w-11 rounded-lg border px-2.5 py-1.5 text-sm font-bold transition-colors ${
                wantSizes.includes(size)
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border/40 text-muted-foreground hover:border-border"
              }`}
            >
              {size}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Notes (optional)</span>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="Signed? Player issue? Slight fade? Say so here." className="min-h-16 rounded-none border-border/40 resize-none" />
      </label>

      <Button type="submit" disabled={submitting || !haveTeam.trim()} className="h-11 w-full rounded-none text-[11px] font-bold uppercase tracking-wider">
        {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Repeat className="mr-2 h-4 w-4" />}
        Put it on the board
      </Button>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Swap only — no cash sales. Listing also opens a forum thread where the swap is arranged.
        Keep your address private, including in public replies.
      </p>
      <button type="button" disabled={submitting} className="min-h-11 text-sm text-muted-foreground underline" onClick={() => { discardForm(); onClose(); }}>Discard draft</button>
    </form>
  );
}

/* ── Confirm-swap chooser ── */
function ConfirmSwapSheet({ target, myListings, onCancel, onPick, busy }) {
  return (
    <div className="space-y-3">
      <DialogTitle className="pr-6">Confirm your swap</DialogTitle>
      <DialogDescription>Only confirm if you swapped for {target.display_name || "this fan"}’s {target.have_team} {target.have_size}. Choose the jersey you gave them.</DialogDescription>
      <div className="grid gap-2">
        {myListings.map((mine) => (
          <button
            key={mine.id}
            type="button"
            disabled={busy}
            onClick={() => { lightImpact(); onPick(mine); }}
            className="flex items-center justify-between border border-border/50 bg-background/40 rounded-lg px-3 py-3 text-left text-sm text-foreground transition-colors hover:border-emerald-500/50"
          >
            <span className="break-words">{mine.have_team}{mine.have_size ? ` (${mine.have_size})` : ""}</span>
            <ArrowLeftRight className="h-4 w-4 shrink-0 text-emerald-400" />
          </button>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Both sides must confirm before the swap counts. When your partner confirms too, you each earn
        150 chips, 50 XP and the Jersey Swapper badge.
      </p>
      <Button type="button" variant="outline" onClick={onCancel} className="h-11 w-full rounded-none border-border/50 text-xs font-bold uppercase tracking-wider">
        Cancel
      </Button>
    </div>
  );
}

/* ── Page ── */
export default function SwapBoard() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useFormDraft("swap:new:open", false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [filters, setFilters] = useState({});
  const { data: listings = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["swapListings"],
    queryFn: () => base44.entities.SwapListing.list("-created_date", 200),
    enabled: appParams.hasBase44Config,
    staleTime: 30_000,
  });

  const active = useMemo(() => listings.filter((listing) => listing.status === "active"), [listings]);
  const recentSwaps = useMemo(
    () => listings.filter((listing) => listing.status === "completed").slice(0, 6),
    [listings],
  );
  const myActive = useMemo(() => active.filter((listing) => listing.is_me), [active]);
  const matches = useMemo(() => findMatches(myActive, active), [myActive, active]);
  const visible = useMemo(() => filterListings(active, filters), [active, filters]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["swapListings"] });

  const withdrawMutation = useMutation({
    mutationFn: (listing) => base44.functions.invoke("swapBoard", { action: "withdraw", listingId: listing.id }),
    onSuccess: () => {
      successImpact();
      setWithdrawTarget(null);
      toast({ title: "Listing withdrawn" });
      refresh();
    },
    onError: (error) => {
      errorImpact();
      const payload = error?.response?.data || error?.data || {};
      toast({ title: "Couldn't withdraw", description: payload.error || error?.message, variant: "destructive" });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: ({ mine, theirs }) =>
      base44.functions.invoke("swapBoard", { action: "confirm", listingId: mine.id, counterpartListingId: theirs.id }),
    onSuccess: (response) => {
      successImpact();
      const data = response?.data || {};
      if (data.state === "completed") {
        toast({ title: "Swap complete! 🏉🤝", description: "+150 chips, +50 XP and the Jersey Swapper badge for both of you." });
      } else {
        toast({ title: "Confirmed on your side", description: data.message || "The swap completes when your partner confirms too." });
      }
      setConfirmTarget(null);
      refresh();
    },
    onError: (error) => {
      errorImpact();
      const payload = error?.response?.data || error?.data || {};
      toast({ title: "Couldn't confirm the swap", description: payload.error || error?.message, variant: "destructive" });
    },
  });

  const busy = withdrawMutation.isPending || confirmMutation.isPending;

  const startConfirm = (theirs) => {
    if (!isAuthenticated) return navigate("/login?next=%2Fswap");
    if (myActive.length === 0) {
      toast({ title: "List a jersey first", description: "A swap is confirmed between two listings — put yours on the board." });
      return;
    }
    lightImpact();
    setConfirmTarget(theirs);
  };

  return (
    <main className="swap-board mx-auto max-w-6xl px-4 pb-10 pt-[calc(6.5rem+env(safe-area-inset-top,0px))] md:px-8">
      <div className="swap-hero mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/forum" className="community-kicker"><Shirt className="h-4 w-4" /> Fan forum · Jersey exchange</Link>
          <h1 className="font-display text-4xl uppercase leading-none tracking-tight sm:text-6xl">
            Jersey <span className="text-accent">Swap Board</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            List a jersey, find a match and agree on the details in the forum. Swaps only, no cash.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => (isAuthenticated ? setShowCreate((current) => !current) : navigate("/login?next=%2Fswap"))}
          className="h-11 rounded-none px-5 text-[11px] font-bold uppercase tracking-wider"
        >
          {showCreate && isAuthenticated ? "Close and keep draft" : <><Plus className="mr-2 h-4 w-4" /> List a jersey</>}
        </Button>
      </div>

      {showCreate && isAuthenticated && (
        <div className="mb-6 max-w-2xl">
          <CreateListingForm onClose={() => setShowCreate(false)} onCreated={() => { setFilters({}); refresh(); }} />
        </div>
      )}

      <Dialog open={!!(confirmTarget || withdrawTarget)} onOpenChange={(open) => {
        if (!open && !busy) { setConfirmTarget(null); setWithdrawTarget(null); }
      }}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl bg-card">
          {confirmTarget && (
            <ConfirmSwapSheet target={confirmTarget} myListings={myActive} busy={busy}
              onCancel={() => setConfirmTarget(null)}
              onPick={(mine) => confirmMutation.mutate({ mine, theirs: confirmTarget })}
            />
          )}
          {withdrawTarget && (
            <>
              <DialogTitle>Withdraw this listing?</DialogTitle>
              <DialogDescription>Your {withdrawTarget.have_team} {withdrawTarget.have_size} will be removed from the board.</DialogDescription>
              <Button variant="destructive" disabled={busy} onClick={() => withdrawMutation.mutate(withdrawTarget)}>Withdraw listing</Button>
              <Button variant="outline" disabled={busy} onClick={() => setWithdrawTarget(null)}>Keep listing</Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Mutual matches */}
      {matches.length > 0 && (
        <section aria-labelledby="swap-matches-heading" className="mb-8 border rounded-xl border-accent/30 bg-card/90 p-4">
          <h2 id="swap-matches-heading" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-accent">
            <Sparkles className="h-4 w-4" /> Your matches
          </h2>
          <div className="mt-3 grid gap-2">
            {matches.slice(0, 6).map(({ mine, theirs }) => (
              <div key={`${mine.id}-${theirs.id}`} className="flex flex-wrap items-center justify-between gap-2 border border-border/40 bg-background/40 px-3 py-2.5">
                <p className="min-w-[min(100%,15rem)] flex-1 break-words text-sm text-foreground">
                  Your <span className="font-bold">{mine.have_team}</span>
                  <ArrowLeftRight className="mx-2 inline h-3.5 w-3.5 text-accent" />
                  {theirs.display_name}&apos;s <span className="font-bold">{theirs.have_team}</span>
                </p>
                <div className="flex gap-2">
                  {theirs.thread_id && (
                    <Link to={`/forum?thread=${theirs.thread_id}`} className="flex h-11 rounded-lg items-center border border-border/50 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                      Discuss
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startConfirm(theirs)}
                    className="flex h-11 rounded-lg items-center gap-1.5 border border-emerald-500/40 bg-emerald-500/10 px-3 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Handshake className="h-3.5 w-3.5" /> We swapped
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Board */}
      {active.length > 0 && (
        <section className="swap-filters mb-5 space-y-3 p-4" aria-label="Find a jersey">
          <div className="grid gap-3 md:grid-cols-[1fr_12rem_auto]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-3.5 z-10 h-4 w-4 text-muted-foreground" />
              <Input aria-label="Search jerseys on offer" placeholder="Search by team or jersey" className="h-11 pl-10" value={filters.query || ""} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
            </label>
            <select aria-label="Jersey size" className="h-11 rounded-lg border bg-background px-3 text-sm" value={filters.size || ""} onChange={(e) => { selectionChanged(); setFilters({ ...filters, size: e.target.value }); }}>
              <option value="">All sizes</option>
              {SIZES.map((size) => <option key={size}>{size}</option>)}
            </select>
            {isAuthenticated && (
              <button type="button" aria-pressed={!!filters.mine} onClick={() => { selectionChanged(); setFilters({ ...filters, mine: !filters.mine }); }} className="min-h-11 rounded-lg border px-4 text-sm font-semibold aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-accent">
                My listings ({myActive.length})
              </button>
            )}
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <p role="status">{visible.length} {visible.length === 1 ? "jersey" : "jerseys"} on offer</p>
            {(filters.query || filters.size || filters.mine) && (
              <button type="button" className="min-h-11 font-semibold text-accent" onClick={() => setFilters({})}>Clear filters</button>
            )}
          </div>
        </section>
      )}
      {isError && listings.length === 0 ? (
        <div role="alert" className="community-empty"><p>We couldn’t load the board.</p><Button onClick={() => refetch()}>Try again</Button></div>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-72 animate-pulse border border-border/30 bg-card/20" />
          ))}
        </div>
      ) : active.length === 0 ? (
        <div className="community-empty">
          <Shirt className="h-10 w-10 text-accent" />
          <h2 className="font-display text-2xl uppercase">Be the first to list a jersey</h2>
          <p>Tell fans what you have and what you’d like in exchange.</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="community-empty">
          <p>No jerseys match these filters.</p>
          <Button variant="outline" onClick={() => setFilters({})}>Show all jerseys</Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              busy={busy}
              onWithdraw={setWithdrawTarget}
              onConfirm={startConfirm}
            />
          ))}
        </div>
      )}

      {/* Recent swaps — social proof */}
      {recentSwaps.length > 0 && (
        <section aria-labelledby="recent-swaps-heading" className="mt-10">
          <h2 id="recent-swaps-heading" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> Recently swapped
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recentSwaps.map((listing) => (
              <ListingCard key={listing.id} listing={listing} busy={busy} onWithdraw={() => {}} onConfirm={() => {}} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 border-t border-border/30 pt-4 text-xs leading-relaxed text-muted-foreground">
        RLT introduces fans. Arrange your swap in the forum thread
        or in person at the Las Vegas event. Swap only — listings offering or asking for money are removed.
        Never post your home address publicly.
      </p>
    </main>
  );
}
