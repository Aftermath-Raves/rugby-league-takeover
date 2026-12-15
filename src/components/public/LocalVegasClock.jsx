import React, { useEffect, useMemo, useState } from "react";
import { LAS_VEGAS_TIME_ZONE } from "@/lib/vegas-time";

function clockFormats(timeZone) {
  return {
    date: new Intl.DateTimeFormat("en-AU", { timeZone, weekday: "short", day: "numeric", month: "short" }),
    time: new Intl.DateTimeFormat("en-AU", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }),
  };
}

export default function LocalVegasClock() {
  const [now, setNow] = useState(() => new Date());
  const clocks = useMemo(() => [
    { label: "Las Vegas", ...clockFormats(LAS_VEGAS_TIME_ZONE) },
    { label: "Your time", ...clockFormats() },
  ], []);

  useEffect(() => {
    const timeout = setTimeout(() => setNow(new Date()), 60000 - Date.now() % 60000);
    return () => clearTimeout(timeout);
  }, [now]);

  return (
    <dl className="vegas-clocks">
      {clocks.map(({ label, time, date }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd><strong>{time.format(now)}</strong> {date.format(now)}</dd>
        </div>
      ))}
    </dl>
  );
}
