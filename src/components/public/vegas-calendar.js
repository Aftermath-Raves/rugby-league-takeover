import { LAS_VEGAS_TIME_ZONE } from "../../lib/vegas-time.js";

// The admin picker writes an ISO instant with a Pacific offset. start_time
// is a free-text notice (e.g. "Doors 6pm"), never a timezone-aware instant.
export function scheduleDate(value) {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))?$/i.test(raw)) return null;
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return null;
  const day = raw.slice(0, 10);
  const midnight = new Date(day);
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== day) return null;
  return { date, allDay: raw.length === 10 };
}

export function localKickoff(value, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const start = scheduleDate(value);
  if (!start || start.allDay || timeZone === LAS_VEGAS_TIME_ZONE) return "";
  return start.date.toLocaleString("en-AU", {
    timeZone, weekday: "short", day: "numeric", month: "short",
    hour: "numeric", minute: "2-digit", hour12: true, timeZoneName: "short",
  });
}

const stamp = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escapeText = (value) => String(value || "").replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");

// RFC 5545 content lines are folded at 75 octets, including the space at
// the beginning of a continuation. Never split a multibyte character.
function fold(text) {
  const encoder = new TextEncoder();
  let size = 0;
  let output = "";
  for (const char of text) {
    const width = encoder.encode(char).length;
    if (size + width > 75) {
      output += "\r\n ";
      size = 1;
    }
    output += char;
    size += width;
  }
  return output;
}

export function calendarFile({ id, title, start, location, description, hours = 1 }) {
  const schedule = scheduleDate(start);
  if (!schedule) return "";
  const { date, allDay } = schedule;
  const times = allDay
    ? ["DTSTART;VALUE=DATE:" + stamp(date).slice(0, 8)]
    : ["DTSTART:" + stamp(date), "DTEND:" + stamp(new Date(date.getTime() + hours * 3600000))];
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rugby League Takeover//Vegas//EN",
    "BEGIN:VEVENT",
    "UID:" + escapeText(id || title + "-" + stamp(date)) + "@rugbyleaguetakeover.com",
    "DTSTAMP:" + stamp(new Date()),
    ...times,
    "SUMMARY:" + escapeText(title),
    "LOCATION:" + escapeText(location),
    "DESCRIPTION:" + escapeText(description),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

export function downloadCalendar(item) {
  const contents = calendarFile(item);
  if (!contents) return;
  const url = URL.createObjectURL(new Blob([contents], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = String(item.title || "Vegas").replace(/[^\w-]+/g, "_") + ".ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
