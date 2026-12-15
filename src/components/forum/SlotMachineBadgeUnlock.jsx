import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { lightImpact, mediumImpact, successImpact, warningImpact } from "@/lib/native/haptics";
import { Coins, Gem, Lock, Sparkles, Trophy, Volume2, VolumeX, ChevronRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import {
  SLOT_BADGES,
  SLOT_SYMBOLS,
  spinReels,
  evaluateReels,
  parseBadgeIds,
  SPIN_COOLDOWN_MS,
  SLOT_BADGES_KEY,
  SLOT_LAST_SPIN_KEY,
} from "@/lib/slot-badges";
import {
  REEL_DURATIONS,
  SPINS_KEY,
  STREAK_KEY,
  STREAK_DATE_KEY,
  MUTE_KEY,
  VALID_BADGE_IDS,
  TIER_ORDER,
  TIER_STYLES,
} from "./slot/slotConstants";
import {
  safeGetItem,
  safeSetItem,
  safeReadIds,
  migrateStorage,
  safeGetNumber,
  setBadgeWinTimestamp,
  isBadgeNew,
  addWinHistory,
  getLastWinSpin,
  setLastWinSpin,
} from "./slot/slotStorage";
import { fmtCountdown, makeReelTrack, getDateStr } from "./slot/slotHelpers";
import LuckyMeter from "./slot/LuckyMeter";
import WinHistoryLog from "./slot/WinHistoryLog";
import StatsPanel from "./slot/StatsPanel";
import LoadingSkeleton from "./slot/LoadingSkeleton";
import { WinCelebration } from "./slot/effects";
import ReelWindow from "./slot/ReelWindow";
import Lever from "./slot/Lever";
import { ProgressRing, CooldownRing } from "./slot/rings";
import TypewriterMessage from "./slot/TypewriterMessage";
import BadgeCard from "./slot/BadgeCard";
import TierGroupHeader from "./slot/TierGroupHeader";
import "./fan-tools.css";

/* ═══════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════ */
const SYMBOL_BY_KEY = Object.fromEntries(SLOT_SYMBOLS.map((s) => [s.key, s]));
const todayUtc = () => new Date().toISOString().slice(0, 10);
const msToNextUtcMidnight = () => {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime();
};

// These marks only appear before the first spin. The landed reels always
// show the symbol supplied by the spin result.
function CabinetMark({ letter }) {
  const paths = {
    R: "M25 63V27H43Q54 27 54 38Q54 45 47 48L55 63H45L38 50H34V63ZM34 42H42Q45 42 45 38Q45 35 42 35H34Z",
    L: "M28 27H38V54H54V63H28Z",
    T: "M24 27H56V36H45V63H35V36H24Z",
  };
  return (
    <svg className="stand-emblem" aria-hidden="true" viewBox="0 0 80 96">
      <path d="M40 4L75 16V52Q75 77 40 92Q5 77 5 52V16Z" fill="#643625" stroke="#ffdf9e" strokeWidth="2"/>
      <path d="M40 8L71 19V51Q71 73 40 87Q9 73 9 51V19Z" fill="#102540" stroke="#f09b45"/>
      <path d="M11 23L40 13L69 23V31L40 21L11 31Z" fill="#f2573e"/>
      <path d="M14 60L40 74L66 60L60 69L40 81L20 69Z" fill="#ffcb70"/>
      <g transform="translate(6 0) skewX(-8)" fillRule="evenodd">
        <path d={paths[letter]} transform="translate(0 2)" fill="#ad492e"/>
        <path d={paths[letter]} fill="#fff8dd"/>
      </g>
    </svg>
  );
}

export default function SlotMachineBadgeUnlock() {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const reducedMotion = useReducedMotion();
  const [loading, setLoading] = useState(true);
  const [reels, setReels] = useState(() => ["R", "L", "T"].map(letter => <CabinetMark key={letter} letter={letter} />));
  const [tracks, setTracks] = useState(() => reels.map((emoji) => [emoji]));
  const [spinning, setSpinning] = useState(false);
  const [reelsStopped, setReelsStopped] = useState([false, false, false]);
  const [leverDown, setLeverDown] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    // Default to muted; read persisted preference
    const stored = safeGetItem(MUTE_KEY, "true");
    return stored === "false";
  });
  const [message, setMessage] = useState("One free spin a day. Match three on the centre line for a badge.");
  const [messageType, setMessageType] = useState("idle");
  const [isWin, setIsWin] = useState(false);
  const [isNewBadgeWin, setIsNewBadgeWin] = useState(false);
  const [lastWonBadgeId, setLastWonBadgeId] = useState(null);
  const [nearMissResult, setNearMissResult] = useState(null);
  const [ownedIds, setOwnedIds] = useState([]);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [totalSpins, setTotalSpins] = useState(0);
  const [streak, setStreak] = useState(0);
  const [screenShake, setScreenShake] = useState(false);
  const [hasSpunToday, setHasSpunToday] = useState(false);
  // Bumped after each win so the history log / stats re-read localStorage —
  // their useMemo(..., []) otherwise showed stale data until a remount.
  const [historyVersion, setHistoryVersion] = useState(0);
  // The 12-card prize wall is ~670px of locked "???" tiles on a phone; it
  // ships collapsed behind a tier summary until the player asks for it.
  const [wallExpanded, setWallExpanded] = useState(false);
  const [activeTier, setActiveTier] = useState("");
  const collectionRef = useRef(null);

  // Server-backed spin state (signed-in users): the daily limit, streak and
  // chip payouts are decided by the slotSpin edge function, not the browser.
  const [extraInfo, setExtraInfo] = useState(null); // { cost, remaining, affordable }
  const serverSpinRef = useRef(null); // pending slotSpin response for finishSpin
  const serverSpunDateRef = useRef(null); // UTC date of last server-recorded spin

  const audioCtxRef = useRef(null);
  const pendingSymbolsRef = useRef(null);
  const ownedIdsRef = useRef(ownedIds);
  const timersRef = useRef([]);
  const containerRef = useRef(null);
  const spinLockRef = useRef(false); // Race condition prevention

  useEffect(() => { ownedIdsRef.current = ownedIds; }, [ownedIds]);

  // finishSpin runs from a timer, so it must read the CURRENT spin count via a
  // ref — the closure's totalSpins is stale, which made the Lucky Meter report
  // "56 spins since last badge win" immediately after a jackpot.
  const totalSpinsRef = useRef(totalSpins);
  useEffect(() => { totalSpinsRef.current = totalSpins; }, [totalSpins]);

  // Cleanup ALL timers on unmount. The AudioContext must be closed too: this
  // component lazy-mounts every time the Fan Tools tab opens, browsers cap
  // concurrent contexts (~6), and leaking one per visit silently kills sound
  // for the rest of the session.
  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    try { audioCtxRef.current?.close?.(); } catch { /* already closed */ }
    audioCtxRef.current = null;
  }, []);

  // ─── Initialize from localStorage ───
  useEffect(() => {
    migrateStorage();
    const ids = safeReadIds();
    setOwnedIds(ids);
    ownedIdsRef.current = ids;
    setTotalSpins(safeGetNumber(SPINS_KEY, 0));

    // Local streak is display-only (the server recomputes it for signed-in
    // users), so a stale/odd stored date is harmless — just show the number.
    setStreak(safeGetNumber(STREAK_KEY, 0));

    // Check if user has spun today
    const lastSpinTs = safeGetNumber(SLOT_LAST_SPIN_KEY, 0);
    const lastSpinDate = lastSpinTs ? getDateStr(new Date(lastSpinTs)) : null;
    setHasSpunToday(lastSpinDate === getDateStr());

    setLoading(false);
  }, []);

  // Merge server badge IDs
  useEffect(() => {
    const serverIds = parseBadgeIds(user?.badges);
    if (serverIds.length) {
      setOwnedIds((prev) => {
        const merged = Array.from(new Set([...prev, ...serverIds])).filter((id) => VALID_BADGE_IDS.has(id));
        return merged;
      });
    }
  }, [user]);

  // ─── Sync server slot state (spins/streak/daily usage follow the account) ───
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const serverSpins = Number(user.slot_total_spins) || 0;
    const serverStreak = Number(user.slot_streak) || 0;
    if (serverSpins > 0) setTotalSpins((prev) => Math.max(prev, serverSpins));
    if (serverStreak > 0) setStreak((prev) => Math.max(prev, serverStreak));
    const lastDate = String(user.slot_last_spin_date || "");
    if (lastDate) serverSpunDateRef.current = lastDate;
    const today = todayUtc();
    const extraUsed = String(user.slot_extra_date || "") === today ? Number(user.slot_extra_count) || 0 : 0;
    setExtraInfo({
      cost: 300,
      remaining: Math.max(0, 3 - extraUsed),
      affordable: (Number(user.casino_chips) || 0) >= 300,
    });
  }, [isAuthenticated, user]);

  // ─── Cooldown timer with visibility change re-check ───
  useEffect(() => {
    const tick = () => {
      // Signed in: the server's daily gate (UTC day) is the ONLY authority.
      // Falling through to the localStorage 24h cooldown here locked out
      // signed-in users who still had a stale guest-spin timestamp — while
      // offering them the paid extra-spin button the server then rejects.
      if (isAuthenticated) {
        const spunToday = serverSpunDateRef.current === todayUtc();
        setHasSpunToday(spunToday);
        setCooldownLeft(spunToday ? msToNextUtcMidnight() : 0);
        return;
      }
      const last = safeGetNumber(SLOT_LAST_SPIN_KEY, 0);
      const remaining = Math.max(0, last + SPIN_COOLDOWN_MS - Date.now());
      setCooldownLeft(remaining);
      // Also update hasSpunToday
      const lastDate = last ? getDateStr(new Date(last)) : null;
      setHasSpunToday(lastDate === getDateStr());
    };
    tick();
    const id = setInterval(tick, 1000);

    // Re-check on visibility change (user returns to tab)
    const handleVisibility = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isAuthenticated]);

  /* ─── Persist mute preference ─── */
  const toggleSound = useCallback(() => {
    lightImpact();
    setSoundEnabled((prev) => {
      const next = !prev;
      safeSetItem(MUTE_KEY, String(!next)); // store as "muted" = true/false
      return next;
    });
  }, []);

  /* ─── Audio ─── */
  const initAudio = useCallback(() => {
    try {
      if (typeof window === "undefined") return;
      if (!window.AudioContext && !window.webkitAudioContext) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch { /* AudioContext unavailable (SSR, restricted) */ }
  }, []);

  const playBeep = useCallback((freq, duration, type = "sine", volume = 0.1) => {
    if (!soundEnabled) return;
    try {
      initAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch { /* ignore */ }
  }, [soundEnabled, initAudio]);

  // All fanfare timers are tracked so an unmount mid-jingle can't fire beeps
  // against a closed AudioContext.
  const playReelClick = useCallback(() => {
    playBeep(1200, 0.04, "square", 0.06);
    timersRef.current.push(setTimeout(() => playBeep(800, 0.03, "square", 0.04), 30));
  }, [playBeep]);

  const playVictory = useCallback(() => {
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      timersRef.current.push(setTimeout(() => playBeep(f, 0.34, "square", 0.12), i * 95))
    );
  }, [playBeep]);

  const playJackpotVictory = useCallback(() => {
    // More dramatic fanfare for new badge wins
    [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      timersRef.current.push(setTimeout(() => playBeep(f, 0.4, "square", 0.14), i * 80))
    );
    // Add a bass boom
    timersRef.current.push(setTimeout(() => playBeep(80, 0.5, "sine", 0.15), 50));
  }, [playBeep]);

  const playBuzzer = useCallback(() => {
    playBeep(170, 0.26, "sawtooth", 0.09);
    timersRef.current.push(setTimeout(() => playBeep(126, 0.36, "sawtooth", 0.08), 130));
  }, [playBeep]);

  const playNearMiss = useCallback(() => {
    playBeep(523.25, 0.18, "triangle", 0.1);
    timersRef.current.push(setTimeout(() => playBeep(440, 0.15, "triangle", 0.08), 200));
  }, [playBeep]);

  /* ─── Badge award ───
     Signed-in wins are already recorded server-side by slotSpin (and synced
     back via refreshUser in finishSpin) — writing the local list to the
     profile here could clobber badges earned on another device, so the
     client-side profile write is guests-never/server-only by design. */
  const awardBadge = useCallback((badge) => {
    if (ownedIdsRef.current.includes(badge.id)) return false;
    const next = Array.from(new Set([...ownedIdsRef.current, badge.id]));
    ownedIdsRef.current = next;
    setOwnedIds(next);
    safeSetItem(SLOT_BADGES_KEY, JSON.stringify(next));
    setBadgeWinTimestamp(badge.id);
    return true; // was newly awarded
  }, []);

  /* ─── Streak logic ─── */
  const updateStreak = useCallback(() => {
    const today = getDateStr();
    const lastDate = safeGetItem(STREAK_DATE_KEY, null);
    const yesterday = getDateStr(new Date(Date.now() - 86400000));

    let newStreak;
    if (lastDate === yesterday) {
      newStreak = streak + 1;
    } else if (lastDate === today) {
      newStreak = streak;
    } else {
      newStreak = 1;
    }

    setStreak(newStreak);
    safeSetItem(STREAK_KEY, String(newStreak));
    safeSetItem(STREAK_DATE_KEY, today);
    setHasSpunToday(true);
  }, [streak]);

  /* ─── Finish Spin ─── */
  const finishSpin = useCallback(() => {
    const finalSymbols = pendingSymbolsRef.current;
    if (!finalSymbols) {
      spinLockRef.current = false;
      return;
    }

    const finalEmojis = finalSymbols.map((s) => s.emoji);
    setReels(finalEmojis);
    setTracks(finalEmojis.map((emoji) => [emoji]));
    setSpinning(false);
    setLeverDown(false);
    setReelsStopped([false, false, false]);

    const server = serverSpinRef.current; // slotSpin response (signed-in spins)
    serverSpinRef.current = null;
    const chipsNote = server?.chipsWon > 0 ? ` +${server.chipsWon} chips banked!` : "";

    const result = evaluateReels(finalSymbols);
    if (result.type === "win") {
      successImpact();
      // The server decides whether the badge was actually new — the local
      // award still runs so guests (and offline state) stay consistent.
      const localNew = awardBadge(result.badge);
      const isNew = server ? !!server.isNewBadge : localNew;
      setIsWin(true);
      setIsNewBadgeWin(isNew);
      setScreenShake(true);
      setLastWonBadgeId(result.badge.id);
      setNearMissResult(null);

      // Track win history and dry-spell tracker. totalSpins already includes
      // this spin (both spin paths bump it before the animation), and it must
      // be read through the ref — the closure value is stale here.
      if (isNew) addWinHistory(result.badge.id);
      setLastWinSpin(totalSpinsRef.current);
      setHistoryVersion((v) => v + 1);

      if (isNew) {
        // Dramatic delay for new badge reveal
        const t1 = setTimeout(() => { playJackpotVictory(); mediumImpact(); }, 200);
        timersRef.current.push(t1);
      } else {
        playVictory();
      }

      // The celebration overlay covers the whole viewport — without this it
      // stayed up until the NEXT spin, i.e. until tomorrow. Clear it after the
      // fanfare; the badge card keeps its golden pulse via lastWonBadgeId.
      const tEnd = setTimeout(() => { setIsWin(false); setIsNewBadgeWin(false); }, isNew ? 3500 : 2500);
      timersRef.current.push(tEnd);

      setMessageType("win");
      setMessage(
        !isNew
          ? `${result.symbol.emoji}${result.symbol.emoji}${result.symbol.emoji} Jackpot hit — you already hold the ${result.badge.label} badge.${chipsNote}`
          : `🎉 Jackpot! ${result.symbol.emoji}${result.symbol.emoji}${result.symbol.emoji} — unlocked the ${result.badge.label} badge!${chipsNote}`
      );
      window.dispatchEvent(new CustomEvent("rlt_badge_event", { detail: { action: "slot_win", badge: result.badge.id } }));
      const t2 = setTimeout(() => setScreenShake(false), 600);
      timersRef.current.push(t2);
    } else if (result.type === "near") {
      warningImpact();
      playNearMiss();
      setMessageType("near");
      setMessage(`So close! 😩 Two ${result.symbol.emoji} on the line — one reel away from the ${result.symbol.key} badge!${chipsNote}`);
      setLastWonBadgeId(null);
      // Determine which reels match and which is the odd one
      const keys = finalSymbols.map((s) => s.key);
      const pairKey = result.symbol.key;
      setNearMissResult({
        matchIndices: keys.map((k, i) => k === pairKey ? i : -1).filter((i) => i >= 0),
        oddIndex: keys.findIndex((k) => k !== pairKey),
      });
    } else {
      playBuzzer();
      setMessageType("loss");
      setMessage(server
        ? "No luck this time — grab an extra spin with chips or come back tomorrow!"
        : "No luck this time. One spin a day — try again tomorrow! Sign in to bank chips and keep badges on your account.");
      setLastWonBadgeId(null);
      setNearMissResult(null);
    }

    // A server spin changed chips/badges on the profile — refresh so the rank
    // card and FanHub pick it up.
    if (server) {
      setExtraInfo(server.extra || null);
      try { Promise.resolve(refreshUser()).catch(() => {}); } catch { /* ignore */ }
    }

    // Release spin lock after all state is set
    const t3 = setTimeout(() => { spinLockRef.current = false; }, 100);
    timersRef.current.push(t3);
  }, [awardBadge, playVictory, playJackpotVictory, playBuzzer, playNearMiss, refreshUser]);

  /* ─── Shared reel animation (used by both guest + server spins) ─── */
  const startSpinAnimation = useCallback((finalSymbols) => {
    const nextTracks = finalSymbols.map((symbol, index) => makeReelTrack(symbol.emoji, index));
    pendingSymbolsRef.current = finalSymbols;

    setIsWin(false);
    setIsNewBadgeWin(false);
    setScreenShake(false);
    setLastWonBadgeId(null);
    setNearMissResult(null);
    setLeverDown(true);
    setMessageType("idle");
    setMessage("Reels are rolling… watch the payline.");
    setTracks(nextTracks);
    setSpinning(true);
    setReelsStopped([false, false, false]);

    timersRef.current.push(setTimeout(() => setLeverDown(false), 380));

    // Spin ticker sounds + drum roll escalation before each reel stops
    Array.from({ length: 18 }).forEach((_, i) => {
      timersRef.current.push(setTimeout(() => playBeep(280 + i * 18, 0.045, "triangle", 0.055), i * 90));
    });

    // Drum roll: rapid escalating beeps in the last 0.5s before each reel stops
    REEL_DURATIONS.forEach((duration) => {
      const drumStart = (duration * 1000) - 500;
      if (drumStart > 0) {
        for (let d = 0; d < 8; d++) {
          timersRef.current.push(setTimeout(
            () => playBeep(600 + d * 80, 0.03, "square", 0.04),
            drumStart + d * 55
          ));
        }
      }
    });

    // Reel stop click sounds + bounce-back indication
    REEL_DURATIONS.forEach((duration, index) => {
      timersRef.current.push(setTimeout(() => {
        playReelClick();
        lightImpact();
        // Indicate this reel has stopped (for bounce-back visual)
        setReelsStopped((prev) => {
          const next = [...prev];
          next[index] = true;
          return next;
        });
        // Clear the stopped indicator after brief flash
        timersRef.current.push(setTimeout(() => {
          setReelsStopped((prev) => {
            const next = [...prev];
            next[index] = false;
            return next;
          });
        }, 300));
      }, duration * 1000));
    });

    timersRef.current.push(setTimeout(finishSpin, Math.max(...REEL_DURATIONS) * 1000 + 120));
  }, [playBeep, playReelClick, finishSpin]);

  /* ─── Handle Spin ───
     Signed in → the slotSpin edge function rolls the reels, enforces the
     daily limit and pays chips; we animate to ITS result. Guests keep the
     local just-for-fun spin (no rewards). mode 'extra' buys a paid spin. */
  const handleSpin = useCallback(async (modeArg) => {
    const mode = modeArg === "extra" ? "extra" : "daily";
    if (spinning || spinLockRef.current) return;
    if (mode === "daily" && cooldownLeft > 0) return;

    // Lock immediately
    spinLockRef.current = true;

    mediumImpact();
    initAudio();
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];

    if (!isAuthenticated) {
      // Guest: local RNG + local 24h cooldown, exactly as before.
      const lastSpin = safeGetNumber(SLOT_LAST_SPIN_KEY, 0);
      const actualCooldown = Math.max(0, lastSpin + SPIN_COOLDOWN_MS - Date.now());
      if (actualCooldown > 0) {
        setCooldownLeft(actualCooldown);
        spinLockRef.current = false;
        return;
      }
      safeSetItem(SLOT_LAST_SPIN_KEY, String(Date.now()));
      setCooldownLeft(SPIN_COOLDOWN_MS);
      const newSpins = totalSpins + 1;
      setTotalSpins(newSpins);
      safeSetItem(SPINS_KEY, String(newSpins));
      updateStreak();
      startSpinAnimation(spinReels());
      return;
    }

    // Signed in: ask the house for the result first, then animate to it.
    setMessageType("idle");
    setMessage(mode === "extra" ? "Chips down — rolling an extra spin…" : "Rolling with the house…");
    try {
      const { data } = await base44.functions.invoke("slotSpin", { mode });
      const symbols = (data?.reels || []).map((key) => SYMBOL_BY_KEY[key] || SLOT_SYMBOLS[0]);
      if (symbols.length !== 3) throw new Error("Spin failed — please try again");

      serverSpinRef.current = data;
      serverSpunDateRef.current = todayUtc();
      setHasSpunToday(true);
      setCooldownLeft(msToNextUtcMidnight());
      if (Number.isFinite(Number(data.totalSpins))) {
        setTotalSpins(Number(data.totalSpins));
        safeSetItem(SPINS_KEY, String(data.totalSpins));
      }
      if (Number.isFinite(Number(data.streak))) setStreak(Number(data.streak));
      if (data.extra) setExtraInfo(data.extra);

      startSpinAnimation(symbols);
    } catch (err) {
      spinLockRef.current = false;
      // The timer wipe at spin start also killed a pending win-overlay
      // auto-clear; a failed spin must never leave the celebration stuck up.
      setIsWin(false);
      setIsNewBadgeWin(false);
      setScreenShake(false);
      const payload = err?.data || {};
      if (payload.extra) setExtraInfo(payload.extra);
      // "Daily spin already used" (429): bring the client into agreement with
      // the server. Without this the SPIN button stayed green after the error,
      // the player tapped into the same wall repeatedly, and the extra-spin
      // offer (gated on cooldownLeft > 0) never appeared.
      if (mode === "daily" && err?.status === 429) {
        serverSpunDateRef.current = todayUtc();
        setHasSpunToday(true);
        setCooldownLeft(msToNextUtcMidnight());
      }
      setMessageType("loss");
      setMessage(payload.error || err?.message || "Spin failed — please try again.");
    }
  }, [spinning, cooldownLeft, totalSpins, isAuthenticated, updateStreak, initAudio, startSpinAnimation]);

  const canSpin = !spinning && cooldownLeft <= 0 && !spinLockRef.current;
  const earnedCount = ownedIds.length;
  const totalBadges = SLOT_BADGES.length;
  const collectionProgress = totalBadges > 0 ? earnedCount / totalBadges : 0;
  const topOwnedBadge = useMemo(() =>
    SLOT_BADGES.filter((b) => ownedIds.includes(b.id)).sort((a, b) => b.rarity - a.rarity)[0],
    [ownedIds]
  );
  // Next target: the most common (easiest) badge the player doesn't own yet
  const nextTargetBadge = useMemo(() =>
    SLOT_BADGES.filter((b) => !ownedIds.includes(b.id)).sort((a, b) => a.rarity - b.rarity)[0],
    [ownedIds]
  );

  // Streak at-risk: user has a streak but hasn't spun today
  const streakAtRisk = streak > 0 && !hasSpunToday && cooldownLeft <= 0;

  // Dry-spell tracker: spins since the last badge win (clamped — server spin
  // counts can arrive ahead of the locally-recorded last-win spin).
  const spinsSinceWin = Math.max(0, totalSpins - getLastWinSpin());

  // One localStorage read per win, not 12 JSON.parses per second: the 1Hz
  // cooldown tick re-renders this component, and isBadgeNew() hit storage for
  // every badge on every render.
  const recentlyWonIds = useMemo(() => {
    void historyVersion; // re-read after each win
    return new Set(SLOT_BADGES.filter((b) => isBadgeNew(b.id)).map((b) => b.id));
  }, [historyVersion]);

  // Group badges by tier
  const badgesByTier = useMemo(() => {
    const groups = {};
    for (const tier of TIER_ORDER) {
      const badges = SLOT_BADGES.filter((b) => b.tier === tier);
      if (badges.length > 0) {
        const ownedCount = badges.filter((b) => ownedIds.includes(b.id)).length;
        groups[tier] = { badges, ownedCount, totalCount: badges.length };
      }
    }
    return groups;
  }, [ownedIds]);

  // Show loading skeleton while initializing
  if (loading) {
    return <LoadingSkeleton />;
  }

  return (
    <motion.div
      ref={containerRef}
      id="slot-machine"
      animate={screenShake && !reducedMotion ? { x: [0, -6, 6, -4, 4, -2, 2, 0], y: [0, -3, 3, -2, 2, 0] } : { x: 0, y: 0 }}
      transition={{ duration: 0.6 }}
      className="stand-tools stand-arcade"
    >
      <header className="stand-masthead">
        <div>
          <p className="stand-overline"><Gem size={15} /> Fan badges</p>
          <h2>Vegas reels</h2>
          <button
            type="button"
            className="stand-balance"
            onClick={() => {
              lightImpact();
              collectionRef.current?.focus({ preventScroll: true });
              collectionRef.current?.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
            }}
          >
            {earnedCount}/{totalBadges} badges · {totalSpins} {totalSpins === 1 ? "spin" : "spins"} <ChevronRight size={14} />
          </button>
        </div>
        <div className="stand-arcade-options">
          {topOwnedBadge && <span className="stand-best"><Trophy size={15}/> {topOwnedBadge.emoji} {topOwnedBadge.tier}</span>}
          <button
            type="button"
            onClick={toggleSound}
            className="stand-sound"
            title={soundEnabled ? "Mute" : "Unmute"}
            aria-label={soundEnabled ? "Mute sound effects" : "Unmute sound effects"}
          >
            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        </div>
      </header>

      <div className="stand-arcade-body">
        {/* ─── Guest practice-mode ribbon ───
            Guests can spin for fun, but nothing banks: no chips, no XP, and
            the badge only lives in this browser. Say so up front instead of
            letting them find out after a "win". */}
        {!isAuthenticated && (
          <div className="stand-practice">
            <p><strong>Practice mode</strong> Sign in to keep badges and earn XP and chips.</p>
            <Link to="/login">Sign in <ChevronRight size={14}/></Link>
          </div>
        )}

        {streak > 0 && (
          <p className="stand-streak">
            <Trophy size={15} /> {streak}-day streak {streakAtRisk ? "· Daily spin available" : ""}
          </p>
        )}

        {/* ─── Collection Complete Celebration ─── */}
        <AnimatePresence>
          {earnedCount === totalBadges && totalBadges > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-4 overflow-hidden"
            >
              <div className="border-2 border-amber-400/40 bg-gradient-to-r from-amber-900/30 via-amber-800/20 to-amber-900/30 p-4 text-center">
                <motion.div
                  animate={reducedMotion ? {} : { rotate: [0, 5, -5, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="text-4xl mb-2"
                >
                  🏆
                </motion.div>
                <p className="text-sm font-black uppercase tracking-wider text-amber-200">Collection Complete!</p>
                <p className="mt-1 text-[10px] text-amber-300/60">You've unlocked all {totalBadges} badges. Legendary status achieved.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── Machine Body ─── */}
        <div className="stand-cabinet" data-active={spinning || isWin}>
          <div aria-hidden="true" className="stand-lamps">
            {Array.from({ length: 24 }, (_, i) => <span key={i} />)}
          </div>

          {/* Reels + Lever */}
          <div className="relative grid grid-cols-1 gap-2.5 xl:grid-cols-[1fr_auto] xl:gap-3">
            <div className="stand-reels grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
              {tracks.map((track, index) => (
                <ReelWindow
                  key={index}
                  track={reducedMotion ? [reels[index]] : track}
                  index={index}
                  spinning={spinning && !reducedMotion}
                  stopped={reelsStopped[index] && !reducedMotion}
                  highlight={!reducedMotion && !!nearMissResult?.matchIndices?.includes(index)}
                  nearMissPulse={!reducedMotion && nearMissResult?.oddIndex === index}
                />
              ))}
            </div>

            <Lever canSpin={canSpin} leverDown={leverDown} onPull={() => handleSpin("daily")} />
          </div>

          {/* Win celebration overlay */}
          <WinCelebration show={isWin} isJackpot={isNewBadgeWin} reduced={reducedMotion} />
        </div>

        {/* ─── Message ─── */}
        <TypewriterMessage text={message} type={messageType} />

        {/* ─── Spin Button with Progress Ring ─── */}
        <div className="stand-spin-controls">
          {/* Cooldown ring - show when on cooldown */}
          {cooldownLeft > 0 && !spinning && (
            <CooldownRing cooldownLeft={cooldownLeft} />
          )}

          {/* Main button with progress ring */}
          <div className="relative flex-1">
            <Button
              type="button"
              disabled={!canSpin}
              onClick={() => handleSpin("daily")}
              aria-label={spinning ? "Reels are spinning" : cooldownLeft > 0 ? `Next spin in ${fmtCountdown(cooldownLeft)}` : "Spin the reels"}
              className="stand-spin-button"
            >
              {spinning ? (
                <span className="flex items-center justify-center gap-2">
                  <Sparkles className="h-4 w-4 animate-pulse" /> Reels spinning
                </span>
              ) : cooldownLeft > 0 ? (
                <span className="flex items-center justify-center gap-2">
                  <Lock className="h-4 w-4" />
                  {/* The daily gate resets at UTC midnight — mid-morning in
                      Australia — so name the actual local time rather than
                      leaving fans to wonder why the wait varies. */}
                  {cooldownLeft > 3600000
                    ? `Next spin ${new Date(Date.now() + cooldownLeft).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
                    : cooldownLeft > 60000
                    ? `${Math.ceil(cooldownLeft / 60000)} min left`
                    : `${Math.ceil(cooldownLeft / 1000)}s left`
                  }
                </span>
              ) : (
                <motion.span
                  animate={reducedMotion ? {} : { scale: [1, 1.02, 1] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  className="flex items-center justify-center gap-2"
                >
                  {/* The physical lever only renders at xl — on phones the
                      button IS the machine, so say what it does. */}
                  <Sparkles className="h-4 w-4" />
                  <span className="xl:hidden">Spin the reels</span>
                  <span className="hidden xl:inline">Pull the lever</span>
                </motion.span>
              )}
            </Button>

            {/* Extra spins — the chips sink. Only offered once today's free
                spin is used, while the daily allowance (3) lasts. */}
            {isAuthenticated && !spinning && cooldownLeft > 0 && extraInfo && extraInfo.remaining > 0 && (
              <Button
                type="button"
                disabled={!extraInfo.affordable || spinLockRef.current}
                onClick={() => handleSpin("extra")}
                title={extraInfo.affordable ? `Buy an extra spin for ${extraInfo.cost} chips` : `You need ${extraInfo.cost} chips for an extra spin`}
                className={`stand-extra mt-2 min-h-[44px] w-full select-none font-semibold ${
                  extraInfo.affordable
                    ? "border border-amber-300/40 bg-gradient-to-r from-amber-500/20 via-amber-400/25 to-amber-500/20 text-amber-200 hover:shadow-[0_0_25px_rgba(251,191,36,0.35)] active:scale-[0.98]"
                    : "border border-purple-500/20 bg-neutral-900 text-slate-500"
                }`}
              >
                <span className="flex items-center justify-center gap-2">
                  <Coins className="h-4 w-4" />
                  {extraInfo.affordable
                    ? `Extra spin · ${extraInfo.cost} chips (${extraInfo.remaining} left)`
                    : `Extra spin needs ${extraInfo.cost} chips`}
                </span>
              </Button>
            )}

            {/* Progress ring indicator below button */}
            <div className="mt-2 flex items-center justify-center gap-2">
              <div className="relative inline-flex items-center justify-center">
                <ProgressRing progress={collectionProgress} size={28} strokeWidth={2} />
                <span className="text-xs text-slate-200">{earnedCount}</span>
              </div>
              <span className="text-xs font-semibold text-slate-300">
                Collection {Math.round(collectionProgress * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* ─── Lucky Meter (pity system) ─── */}
        <LuckyMeter spinsSinceWin={spinsSinceWin} />

        {/* ─── Badge Grid with Tier Grouping ─── */}
        <div className="stand-collection" tabIndex={-1} ref={collectionRef} role="region" aria-labelledby="stand-collection-title">
          <h3 id="stand-collection-title">Badge collection <span>{earnedCount} / {totalBadges}</span></h3>
          {nextTargetBadge && (
            <p className="stand-badge-next">Next target <strong>{nextTargetBadge.emoji} {nextTargetBadge.label}</strong></p>
          )}

          {/* Collapsed by default: the full wall is ~670px of locked "???"
              tiles on a phone. The summary keeps the collect-them-all shape
              (six tier chips with fill bars) and shows any badges actually
              owned; the full grid is one tap away. */}
          {!wallExpanded ? (
            <>
              {/* Grid, not flex-wrap: the forum shell's `* { min-width: 0 }`
                  clipping guard nukes min-w-[30%] and crammed all six chips
                  onto one row. Grid columns are immune to that reset. */}
              <div className="stand-tiers">
                {TIER_ORDER.map((tierName) => {
                  const group = badgesByTier[tierName];
                  if (!group) return null;
                  const style = TIER_STYLES[tierName] || TIER_STYLES.Common;
                  const pct = group.totalCount > 0 ? group.ownedCount / group.totalCount : 0;
                  return (
                    <button key={tierName} type="button"
                      className={`${style.border} ${style.bg}`}
                      aria-expanded={activeTier === tierName}
                      aria-controls={activeTier === tierName ? "stand-selected-tier" : undefined}
                      aria-label={`${tierName}, ${group.ownedCount} of ${group.totalCount} collected`}
                      onClick={() => { lightImpact(); setActiveTier(current => current === tierName ? "" : tierName); }}>
                      <span className={style.text}>{tierName}</span>
                      <span className="stand-tier-count">{group.ownedCount}/{group.totalCount} <ChevronDown size={13} /></span>
                      <span className="stand-tier-meter"><span className={style.text} style={{ width: `${pct * 100}%` }}/></span>
                    </button>
                  );
                })}
              </div>
              {activeTier ? (
                <div id="stand-selected-tier" className="stand-prizes">
                  {badgesByTier[activeTier].badges.map(badge => (
                    <BadgeCard key={badge.id} badge={badge} owned={ownedIds.includes(badge.id)}
                      isNewWin={lastWonBadgeId === badge.id} isRecentlyWon={recentlyWonIds.has(badge.id)} />
                  ))}
                </div>
              ) : earnedCount > 0 && (
                <div className="stand-prizes">
                  {SLOT_BADGES.filter((b) => ownedIds.includes(b.id)).map((badge) => (
                    <BadgeCard
                      key={badge.id}
                      badge={badge}
                      owned
                      isNewWin={lastWonBadgeId === badge.id}
                      isRecentlyWon={recentlyWonIds.has(badge.id)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="stand-prizes">
              {TIER_ORDER.map((tierName) => {
                const group = badgesByTier[tierName];
                if (!group) return null;
                return (
                  <React.Fragment key={tierName}>
                    <TierGroupHeader
                      tierName={tierName}
                      ownedCount={group.ownedCount}
                      totalCount={group.totalCount}
                    />
                    {group.badges.map((badge) => (
                      <BadgeCard
                        key={badge.id}
                        badge={badge}
                        owned={ownedIds.includes(badge.id)}
                        isNewWin={lastWonBadgeId === badge.id}
                        isRecentlyWon={ownedIds.includes(badge.id) && recentlyWonIds.has(badge.id)}
                      />
                    ))}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          <button
            type="button"
            aria-expanded={wallExpanded}
            onClick={() => {
              lightImpact();
              setActiveTier("");
              if (wallExpanded) {
                collectionRef.current?.focus({ preventScroll: true });
                collectionRef.current?.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
              }
              setWallExpanded((p) => !p);
            }}
            className="stand-show-all"
          >
            {wallExpanded ? "Hide the full ladder" : `Show all ${totalBadges} rewards`}
          </button>

          {!isAuthenticated && earnedCount > 0 && (
            <p className="mt-2.5 text-[10px] text-slate-500">
              Log in to show your badges next to your name in the forum.
            </p>
          )}
        </div>

        {/* ─── Win History ─── */}
        <WinHistoryLog refreshKey={historyVersion} />

        {/* ─── Statistics ─── */}
        <StatsPanel
          refreshKey={historyVersion}
          totalSpins={totalSpins}
          ownedCount={earnedCount}
          totalBadges={totalBadges}
          streak={streak}
          topBadge={topOwnedBadge}
        />
      </div>
    </motion.div>
  );
}
