import React, { useState } from "react";
import { selectionChanged, lightImpact } from "@/lib/native/haptics";
import { MapPin, Plus, Search } from "lucide-react";
import { matchesDiscussion } from "./feed/discovery";

// Keep the original quick picks as examples. Anyone can enter the section
// printed on their ticket, including one outside these ranges.
const groups = [[101, 110], [114, 118], [120, 128], [140, 144]];

function initialSection() {
  try {
    return localStorage.getItem("rlt_seat_claimed")?.match(/^Section ([a-z0-9]{1,6})$/i)?.[1] || "";
  } catch { return ""; }
}

export default function StadiumSeatPlanner({ onFilterSearch, onClaimSeat, threads = [] }) {
  const [section, setSection] = useState(initialSection);
  const [group, setGroup] = useState(null);
  const valid = /^[a-z0-9]{1,6}$/i.test(section);
  const query = "Section " + section.toUpperCase();
  const count = valid ? threads.filter((thread) => matchesDiscussion(thread, query.toLowerCase())).length : 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/15 bg-card/95">
      <div className="relative border-b border-dashed border-white/20 bg-gradient-to-r from-primary/10 to-transparent p-5 sm:p-6">
        <p className="community-kicker"><MapPin className="h-4 w-4" /> Allegiant Stadium</p>
        <h2 className="font-display text-3xl uppercase leading-tight">Find fans in your section</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
          Use the section on your ticket to find meetups. Keep your row, seat number and ticket barcode private.
        </p>
      </div>
      <div className="space-y-5 p-4 sm:p-6">
        <form onSubmit={(event) => { event.preventDefault(); if (valid) onFilterSearch(query); }}>
          <label htmlFor="stadium-section" className="mb-2 block text-sm font-semibold">Your section</label>
          <input
            id="stadium-section"
            className="h-12 w-full rounded-lg border border-white/20 bg-background/80 px-4 text-base font-bold"
            autoComplete="off"
            maxLength={6}
            placeholder="e.g. 124"
            value={section}
            onChange={(event) => setSection(event.target.value.trim().toUpperCase())}
            aria-invalid={section !== "" && !valid}
            aria-describedby="stadium-result"
          />
        </form>
        <div>
          <p className="mb-2 text-sm font-semibold">Or choose a range</p>
          <div className="community-ranges">
            <svg className="community-pitch" aria-hidden="true" viewBox="0 0 212 112">
              <rect x="1" y="1" width="210" height="110" rx="6" fill="#063f36" stroke="#56b7a7" />
              <path d="M10 2V110 M30 2V110 M50 2V110 M70 2V110 M90 2V110 M122 2V110 M142 2V110 M162 2V110 M182 2V110 M202 2V110" stroke="#5ad7b8" opacity=".25" />
              <path d="M106 2V110 M10 2V110 M202 2V110" stroke="#bffbea" opacity=".7" strokeWidth="2" />
              <path d="M3 40H14 M3 72H14 M7 40V72 M197 40H208 M197 72H208 M205 40V72" stroke="#ffdb89" strokeWidth="3" />
            </svg>
            {groups.map(([start, end]) => (
              <button
                type="button"
                key={start}
                aria-expanded={group?.[0] === start}
                onClick={() => { selectionChanged(); setGroup(group?.[0] === start ? null : [start, end]); }}
                className="min-h-11 rounded-lg border border-white/15 text-sm font-semibold tabular-nums hover:bg-white/5 aria-expanded:border-accent/60 aria-expanded:bg-accent/10 aria-expanded:text-accent"
              >
                {start} – {end}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Section shortcuts only. Check your ticket for seat directions.</p>
          {group && (
            <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-background/70 p-2 sm:grid-cols-5">
              {Array.from({ length: group[1] - group[0] + 1 }, (_, i) => String(i + group[0])).map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={section === id}
                  aria-label={"Section " + id}
                  className="min-h-11 rounded-lg border border-white/15 text-sm font-bold hover:bg-white/5 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  onClick={() => { if (section !== id) selectionChanged(); setSection(id); }}
                >
                  {id}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-white/15 pt-4">
          <p id="stadium-result" role="status" className="text-sm leading-relaxed text-slate-300">
            {!section ? "Choose a section to search or write a meetup post."
              : !valid ? "Use only letters and numbers."
              : count ? count + (count === 1 ? " discussion mentions " : " discussions mention ") + query + "."
              : "No discussions found for " + query + ". Start a meetup post."}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button type="button" disabled={!valid} onClick={() => { lightImpact(); onFilterSearch(query); }}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/20 text-sm font-bold hover:bg-white/5 disabled:opacity-50">
              <Search className="h-4 w-4" /> Find posts
            </button>
            <button type="button" disabled={!valid} onClick={() => onClaimSeat(query)}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              <Plus className="h-4 w-4" /> Write a meetup post
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
