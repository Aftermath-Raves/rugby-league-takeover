import React from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, CalendarDays, MapPin, ArrowUpRight, ArrowDown, Ticket } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { lightImpact, selectionChanged } from "@/lib/native/haptics";
import TeamCrest from "./TeamCrest";
import { formatVegasDateTime, formatVegasDate } from "@/lib/vegas-time";
import { downloadCalendar, localKickoff, scheduleDate } from "./vegas-calendar";
import { scrollToAnchor } from "@/lib/scroll-to-anchor";
import "./vegas-week.css";

const norm = (s) => String(s || "").trim().toLowerCase();

// A single, scalable stadium plate behind the actual club crests. The
// three tiers of seats follow the same curve as the floodlight gantry.
const Stadium = React.memo(function Stadium() {
  return (
    <svg viewBox="0 0 640 232" preserveAspectRatio="none" className="fixture-bowl" aria-hidden="true" focusable="false">
      <path d="M0 0H640V14Q320 108 0 14Z" fill="#030916" opacity=".6" />
      <g fill="none" strokeLinecap="round">
        <path d="M0 10Q320 111 640 10" stroke="#202b40" strokeWidth="14" />
        <path d="M0 6Q320 107 640 6" stroke="#d7e2f3" opacity=".25" strokeWidth="6" strokeDasharray="2 12" />
        <path d="M0 12Q320 113 640 12" stroke="#ef602f" strokeWidth="2" />
        <path d="M0 18Q320 119 640 18" stroke="#ffda8d" strokeWidth="2" strokeDasharray="1 5" />
        <path d="M19 22Q68 36 120 46M520 46Q572 36 621 22" stroke="#fff7d4" strokeWidth="6" strokeDasharray="2 7" />
      </g>
      <path d="M0 105Q320 202 640 105V232H0Z" fill="#050c1f" />
      <g fill="none" strokeWidth="2">
        <path d="M0 105Q320 202 640 105" stroke="#f77849" opacity=".5" />
        <path d="M0 111Q320 206 640 111M0 122Q320 210 640 122M0 132Q320 216 640 132" stroke="#ffce72" strokeDasharray="1 5 2 13 3 21" opacity=".52" />
        <path d="M0 117Q320 207 640 117M0 128Q320 214 640 128M0 143Q320 220 640 143" stroke="#aacbff" strokeDasharray="2 12 1 7 1 9" opacity=".38" />
        <path d="M0 150Q320 222 640 150" stroke="#ef4927" strokeWidth="4" opacity=".54" />
        <path d="M0 156Q320 225 640 156" stroke="#f8c277" strokeDasharray="14 6" opacity=".52" />
      </g>
      <path d="M0 177Q320 223 640 177V232H0Z" fill="#132d38" />
      <path d="M0 179Q320 223 640 179M0 201H640M0 223H640M320 201V232M195 201L153 232M445 201L487 232" stroke="#fff1c6" fill="none" opacity=".35" />
    </svg>
  );
});

// Only the small decorative layers move. Pointer position never affects
// button geometry or causes React renders during a hover.
function aimSpotlight(e) {
  if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--light-x", ((e.clientX - box.left) / box.width) * 100 + "%");
}

function TeamBadge({ name, logo }) {
  return (
    <div className="fixture-team">
      <TeamCrest name={name} logo={logo} className="crest" />
      <span>{name}</span>
    </div>
  );
}

function Fixture({ match, logoFor, number }) {
  const final = match.status === "final" && match.home_score != null && match.away_score != null;
  const homeWon = final && Number(match.home_score) > Number(match.away_score);
  const awayWon = final && Number(match.away_score) > Number(match.home_score);
  const schedule = scheduleDate(match.kickoff);
  const localTime = localKickoff(match.kickoff);
  const title = match.home_team + " vs " + match.away_team;
  const addGame = () => downloadCalendar({
    id: match.id, title, start: match.kickoff, hours: 1,
    description: "Rugby League Takeover • Las Vegas",
    location: match.venue || "Las Vegas, NV",
  });

  return (
    <article aria-label={title} className="week-panel fixture-pass flex flex-col overflow-hidden"
      onPointerMove={aimSpotlight}
      onPointerLeave={e => e.currentTarget.style.removeProperty("--light-x")}>
      <header className="fixture-mast">
        <div className="flex min-w-0 items-center gap-3">
          <span className="fixture-index" aria-hidden="true">{String(number).padStart(2, "0")}</span>
          <p className="week-kicker">{match.label || "Rugby League"}</p>
        </div>
          {final ? (
            <span className="text-right text-xs font-bold text-emerald-300">{match.result_note || "Full time"}</span>
          ) : (
            <span className="text-right text-xs font-semibold text-muted-foreground">{schedule ? formatVegasDate(match.kickoff) : "Date TBC"}</span>
          )}
      </header>
      <div className="fixture-board">
        <Stadium />
        <div className="fixture-teams">
          <TeamBadge name={match.home_team} logo={logoFor(match.home_team, match.home_logo)} />
          <div className="fixture-score">
            {final ? (
              <>
                <span className={homeWon ? "text-accent" : ""}>{match.home_score}</span>
                <span className="mx-1.5 text-muted-foreground">–</span>
                <span className={awayWon ? "text-accent" : ""}>{match.away_score}</span>
              </>
            ) : <span className="fixture-vs">VS</span>}
          </div>
          <TeamBadge name={match.away_team} logo={logoFor(match.away_team, match.away_logo)} />
        </div>
      </div>

      <div className="fixture-stub grid gap-3 px-4 py-5 sm:px-6">
        {final ? (
          <p className="text-center text-sm font-semibold">
            {homeWon || awayWon ? (homeWon ? match.home_team : match.away_team) + " win" : "Draw"}
          </p>
        ) : (
          <div className="fixture-times">
            <div>
              <span className="shrink-0 text-muted-foreground">Las Vegas</span>
              <strong>{schedule && !schedule.allDay ? formatVegasDateTime(match.kickoff) : "Kick-off TBC"}</strong>
            </div>
            {localTime && (
              <div>
                <span className="shrink-0 text-muted-foreground">Your time</span>
                <strong className="text-accent">{localTime}</strong>
              </div>
            )}
          </div>
        )}
        {match.venue && (
          <p className="flex items-center justify-center gap-1.5 text-center text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" /> {match.venue}
          </p>
        )}
        {(match.ticket_url || (!final && schedule)) && (
          <div className="fixture-actions flex flex-wrap gap-2">
            {!final && schedule && (
              <button type="button" onClick={() => { lightImpact(); addGame(); }} className="week-link grow" aria-label={"Add " + title + " to calendar"}>
                <CalendarPlus size={17} /> Add to calendar
              </button>
            )}
            {match.ticket_url && (
              <a onClick={lightImpact} href={match.ticket_url} target="_blank" rel="noreferrer" className="week-link gold grow">
                <Ticket size={17} /> Tickets <ArrowUpRight size={15} />
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function MatchupsSection() {
  const { data: matchups = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["matchups"],
    queryFn: () => base44.entities.Matchup.list("sort_order", 50),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });
  const { data: teams = [] } = useQuery({
    queryKey: ["teams"],
    queryFn: () => base44.entities.Team.list("name", 200),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });

  // Prefer the club's current uploaded crest (resolved by name), then the snapshot
  // stored on the match-up, then fall back to the auto monogram in TeamCrest.
  const logoByName = new Map((teams || []).map((t) => [norm(t.name), t.logo_url || ""]));
  const logoFor = (name, snapshot) => logoByName.get(norm(name)) || snapshot || "";

  const visible = matchups.filter((m) => m.is_published !== false && m.home_team && m.away_team);

  return (
    <section id="matchups" style={{ scrollMarginTop: "96px" }} className="rlt-week fixture-week">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="week-kicker mb-2 flex items-center gap-2"><CalendarDays size={16} /> Match day</p>
            <h2 className="fixture-heading">The match-ups</h2>
          </div>
          <a href="#events" onClick={(event) => { event.preventDefault(); selectionChanged(); scrollToAnchor("#events"); }} className="week-link">
            Fan events <ArrowDown size={16} />
          </a>
        </header>
        {!visible.length ? (
          <div role="status" className="week-panel fixture-empty">
            <Stadium />
            <span>
            {isLoading ? "Loading fixtures…" : isError ? "The fixture list couldn’t load." : "Check back here for confirmed teams and kick-off times."}
            </span>
            {isError && (
              <button type="button" className="week-link" disabled={isFetching} onClick={() => refetch()}>
                {isFetching ? "Trying again…" : "Try again"}
              </button>
            )}
          </div>
        ) : (
          <div className={visible.length === 1 ? "mx-auto max-w-2xl" : "grid gap-5 md:grid-cols-2"}>
            {visible.map((match, index) => <Fixture key={match.id} match={match} logoFor={logoFor} number={index + 1} />)}
          </div>
        )}
      </div>
    </section>
  );
}
