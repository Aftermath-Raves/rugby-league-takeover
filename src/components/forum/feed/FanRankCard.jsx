import React from "react";
import { Crown, Coins, Flame, ArrowUpRight, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { selectionChanged } from "@/lib/native/haptics";
import "./supporter.css";

// Mirrors the rank thresholds used by the forum action service.
const RANKS = [
  { min: 0, name: "Rookie Punter" },
  { min: 60, name: "Lucky Local" },
  { min: 180, name: "Table Regular" },
  { min: 450, name: "Pit Boss" },
  { min: 900, name: "High Roller" },
  { min: 1500, name: "Whale" },
  { min: 2500, name: "Vegas Royalty" },
];

function Medal({ level = 0 }) {
  return (
    <div className="supporter-medal" aria-hidden="true">
      {level === RANKS.length - 1 ? <Crown size={21} /> : <Star size={19} />}
    </div>
  );
}

const points = n => Math.max(0, Math.floor(Number(n) || 0));

export default function FanRankCard() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) {
    return (
      <section className="supporter-rank-slip">
        <div><Medal /><h3>Fan rewards</h3></div>
        <p>Earn chips and climb the ranks when you post, reply or react.</p>
        <Link to="/login?next=%2Fforum" onClick={selectionChanged}>
          Log in to join <ArrowUpRight size={16} />
        </Link>
      </section>
    );
  }

  const xp = points(user?.casino_xp);
  const chips = points(user?.casino_chips);
  const streak = points(user?.casino_streak);
  const level = RANKS.reduce((best, rank, idx) => xp >= rank.min ? idx : best, 0);
  const current = RANKS[level];
  const next = RANKS[level + 1];
  const percent = next ? Math.round(100 * (xp - current.min) / (next.min - current.min)) : 100;

  return (
    <section className="supporter-rank-slip">
      <div>
        <Medal level={level} />
        <div>
          <span>Your fan rank</span>
          <h3>{user?.casino_rank || current.name}</h3>
        </div>
        <strong>{xp.toLocaleString()} XP</strong>
      </div>
      <progress max={100} value={percent} aria-label="Fan rank progress" />
      <p>{next ? `${next.min - xp} XP to ${next.name}` : "Highest rank reached"}</p>
      <ul>
        <li><Coins size={16} aria-hidden="true" /> {chips.toLocaleString()} {chips === 1 ? "chip" : "chips"}</li>
        <li><Flame size={16} aria-hidden="true" /> {streak} day streak</li>
      </ul>
      <details>
        <summary>How to earn XP</summary>
        <p>Earn 10 XP for a post, 5 for a reply and 2 for a reaction. Daily streaks earn extra bonuses.</p>
      </details>
      <Link to="/account?tab=fanhub" onClick={selectionChanged}>Open fan hub <ArrowUpRight size={16} /></Link>
    </section>
  );
}
