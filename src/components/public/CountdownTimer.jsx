import React, { useEffect, useMemo, useState } from "react";
import { CalendarClock, ArrowUpRight } from "lucide-react";
import LocalVegasClock from "./LocalVegasClock";

const UNITS = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Mins" },
  { key: "seconds", label: "Secs" },
];

function getRemaining(target) {
  const diff = target - Date.now();
  if (diff <= 0) return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const seconds = Math.floor(diff / 1000);
  return {
    done: false,
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

const pad = (n) => String(n).padStart(2, "0");

export default function CountdownTimer({ settings = {} }) {
  const target = useMemo(() => {
    const t = settings.countdown_date ? new Date(settings.countdown_date).getTime() : NaN;
    return Number.isFinite(t) ? t : null;
  }, [settings.countdown_date]);

  const [remaining, setRemaining] = useState(() => (target ? getRemaining(target) : null));

  useEffect(() => {
    if (!target || settings.countdown_enabled === false) return undefined;
    setRemaining(getRemaining(target));
    if (target <= Date.now()) return undefined;
    const id = setInterval(() => {
      const next = getRemaining(target);
      setRemaining(next);
      if (next.done) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [target, settings.countdown_enabled]);

  // Hidden if disabled or no valid future/!date configured.
  if (settings.countdown_enabled === false || !target || !remaining) return null;

  return (
    <section className="vegas-ticket" aria-label="Las Vegas countdown and local times">
      <div className="vegas-ticket-caption">
        <p><CalendarClock size={15} /> {settings.countdown_subtitle || "Las Vegas"}</p>
        <h2>{remaining.done ? "The takeover is live" : (settings.countdown_title || "The takeover begins in")}</h2>
        {settings.countdown_cta_url && settings.countdown_cta_label && (
          <a href={settings.countdown_cta_url} target="_blank" rel="noreferrer">
            {settings.countdown_cta_label} <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      {!remaining.done && (
        <div role="timer" aria-label="Countdown to Las Vegas event" className="vegas-units">
          {UNITS.map(({ key, label }) => (
            <div key={key}><strong><span key={remaining[key]}>{pad(remaining[key])}</span></strong> {label}</div>
          ))}
        </div>
      )}
      <LocalVegasClock />
    </section>
  );
}
