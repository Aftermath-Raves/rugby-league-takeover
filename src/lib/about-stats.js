import { Users, Flag, CalendarDays } from "lucide-react";

// The homepage "About" stat band: three fixed slots. Icons live in code; the
// number and label of each slot are admin-editable via site_settings.about_stats
// (migration 0042), stored as [{ value, label }, ...].
export const ABOUT_STAT_SLOTS = [
  { key: "supporters", icon: Users, defaultValue: 17000, defaultLabel: "Supporters" },
  { key: "legacy", icon: Flag, defaultValue: 4, defaultLabel: "Years Running" },
  { key: "days", icon: CalendarDays, defaultValue: 7, defaultLabel: "Days of Events" },
];

export const ABOUT_STAT_MAX_VALUE = 100000000;
export const ABOUT_STAT_MAX_LABEL = 40;

function toArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

// A value the count-up animation can actually run to: a finite, non-negative
// whole number no larger than the cap. Anything else is rejected (null).
export function cleanStatValue(value) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/,/g, "").trim());
  if (!Number.isFinite(n) || n < 0 || n > ABOUT_STAT_MAX_VALUE) return null;
  return Math.floor(n);
}

export function cleanStatLabel(label) {
  if (typeof label !== "string") return null;
  const trimmed = label.trim().slice(0, ABOUT_STAT_MAX_LABEL).trim();
  return trimmed || null;
}

// Each slot falls back to its default INDEPENDENTLY, so one bad entry cannot
// blank the band. Always exactly three slots; extras are ignored.
export function parseAboutStats(raw) {
  const entries = toArray(raw);
  return ABOUT_STAT_SLOTS.map((slot, i) => {
    const entry = entries[i] && typeof entries[i] === "object" ? entries[i] : {};
    const value = cleanStatValue(entry.value);
    const label = cleanStatLabel(entry.label);
    return {
      key: slot.key,
      icon: slot.icon,
      value: value ?? slot.defaultValue,
      label: label ?? slot.defaultLabel,
      suffix: "",
    };
  });
}

// The complete, plain-data array the admin editor works on and writes back:
// always all three slots, never a sparse array.
export function aboutStatsForEditing(raw) {
  return parseAboutStats(raw).map(({ value, label }) => ({ value, label }));
}

// Legacy public values are tolerant. Edits must be exact, including pasted
// thousands separators, so invalid input never silently publishes a default.
export function parseStatInput(raw) {
  if (typeof raw !== "number" && typeof raw !== "string") return null;
  const text = String(raw).trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
  const number = Number(text.replace(/,/g, ""));
  return number <= ABOUT_STAT_MAX_VALUE ? number : null;
}

export function normalizeAboutStatsInput(rows) {
  if (!Array.isArray(rows) || rows.length !== ABOUT_STAT_SLOTS.length) return null;
  const stats = [];
  for (const row of rows) {
    const value = parseStatInput(row?.value);
    const label = typeof row?.label === "string" ? row.label.trim() : "";
    if (value === null || !label || label.length > ABOUT_STAT_MAX_LABEL) return null;
    stats.push({ value, label });
  }
  return stats;
}

export async function saveHomepageFigures(entity, id, rows) {
  const stats = normalizeAboutStatsInput(rows);
  if (!stats) throw new Error("Check the numbers and labels before saving.");
  const patch = { about_stats: stats };
  const saved = id ? await entity.update(id, patch) : await entity.create(patch);

  // The client echoes the submitted update. Verify against the very same
  // settings view and ordering used by Home, without substituting defaults.
  let current;
  try {
    [current] = await entity.list("-updated_date", 1);
  } catch {
    throw new Error("Couldn’t verify the saved figures. Refresh and check them before retrying.");
  }
  if (current && !Object.hasOwn(current, "about_stats")) {
    throw new Error("Homepage figures are missing from the settings view. Check database migration 0042.");
  }
  const actual = normalizeAboutStatsInput(toArray(current?.about_stats));
  if (!current?.id || current.id !== (id ?? saved?.id) || !actual ||
      stats.some((row, i) => row.value !== actual[i].value || row.label !== actual[i].label)) {
    throw new Error("The homepage settings don’t match these figures. Refresh and check them before retrying.");
  }
  return current;
}

// Turn a rejected site-settings save into something an admin can act on.
// A write naming a column the database doesn't have yet (migration not run)
// comes back from PostgREST as PGRST204 "Could not find the 'x' column", or
// from Postgres as 42703 "column x does not exist".
export function describeSettingsSaveError(error) {
  const code = String(error?.status ?? error?.code ?? error?.details?.code ?? "");
  const message = String(error?.message || error?.details?.message || "");
  const missingColumn =
    code === "PGRST204" ||
    code === "42703" ||
    /could not find the '[^']+' column/i.test(message) ||
    /column "?[\w.]+"? (of relation "?[\w.]+"? )?does not exist/i.test(message);
  if (missingColumn && /about_stats/.test(message)) {
    return "The Stat Band needs a database update: run migration 0042 (supabase/migrations/0042_about_stats.sql) in the Supabase SQL editor, then save again.";
  }
  if (missingColumn) {
    return `The database is missing a settings column — a migration has not been run. ${message}`.trim();
  }
  return message || "The settings could not be saved. Nothing was changed — please try again.";
}
