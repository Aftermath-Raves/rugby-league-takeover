import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ABOUT_STAT_SLOTS,
  parseAboutStats,
  aboutStatsForEditing,
  describeSettingsSaveError,
} from "../src/lib/about-stats.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const DEFAULTS = [
  { value: 17000, label: "Supporters" },
  { value: 4, label: "Years Running" },
  { value: 7, label: "Days of Events" },
];
const plain = (stats) => stats.map(({ value, label }) => ({ value, label }));

// Owner report: "nowhere to edit these stats?" — the homepage stat band was
// hardcoded in AboutSection.jsx.

test("three fixed slots with the original defaults and icons", () => {
  assert.equal(ABOUT_STAT_SLOTS.length, 3);
  assert.deepEqual(plain(parseAboutStats(undefined)), DEFAULTS);
  assert.deepEqual(plain(parseAboutStats([])), DEFAULTS);
  assert.deepEqual(plain(parseAboutStats(null)), DEFAULTS);
  for (const s of parseAboutStats([])) assert.ok(s.icon, "every slot keeps its code-side icon");
});

test("admin values replace the defaults", () => {
  const out = parseAboutStats([
    { value: 18500, label: "Fans" },
    { value: 5, label: "Years" },
    { value: 6, label: "Days" },
  ]);
  assert.deepEqual(plain(out), [
    { value: 18500, label: "Fans" },
    { value: 5, label: "Years" },
    { value: 6, label: "Days" },
  ]);
});

test("each slot falls back independently — one bad entry cannot blank the band", () => {
  const out = plain(parseAboutStats([{ value: -1, label: "" }, { value: 9, label: "Nine" }, null]));
  assert.deepEqual(out, [DEFAULTS[0], { value: 9, label: "Nine" }, DEFAULTS[2]]);
});

test("values that would break the count-up animation are rejected", () => {
  for (const bad of [-5, NaN, Infinity, -Infinity, 100000001, "abc", "", null, true, {}]) {
    assert.equal(parseAboutStats([{ value: bad, label: "X" }])[0].value, 17000, `rejects ${String(bad)}`);
  }
  assert.equal(parseAboutStats([{ value: 100000000 }])[0].value, 100000000, "the cap itself is allowed");
  assert.equal(parseAboutStats([{ value: 0 }])[0].value, 0, "zero is allowed");
  assert.equal(parseAboutStats([{ value: 12.9 }])[0].value, 12, "decimals are floored");
  assert.equal(parseAboutStats([{ value: "250" }])[0].value, 250, "numeric strings are accepted");
});

test("labels are trimmed and capped at 40 characters", () => {
  const long = "x".repeat(60);
  assert.equal(parseAboutStats([{ value: 1, label: long }])[0].label.length, 40);
  assert.equal(parseAboutStats([{ value: 1, label: "  Fans  " }])[0].label, "Fans");
  assert.equal(parseAboutStats([{ value: 1, label: "   " }])[0].label, "Supporters");
  assert.equal(parseAboutStats([{ value: 1, label: 42 }])[0].label, "Supporters");
});

test("accepts a JSON string as well as an array", () => {
  assert.deepEqual(plain(parseAboutStats('[{"value":3,"label":"Three"}]'))[0], { value: 3, label: "Three" });
  assert.deepEqual(plain(parseAboutStats("not json")), DEFAULTS);
  assert.deepEqual(plain(parseAboutStats('{"value":3}')), DEFAULTS);
});

test("always exactly three slots, extras ignored", () => {
  const many = Array.from({ length: 6 }, (_, i) => ({ value: i + 1, label: `L${i}` }));
  assert.equal(parseAboutStats(many).length, 3);
  assert.equal(parseAboutStats([{ value: 1, label: "a" }]).length, 3);
});

test("the editor works on a complete, plain three-slot array", () => {
  const rows = aboutStatsForEditing([{ value: 1, label: "One" }]);
  assert.deepEqual(rows, [{ value: 1, label: "One" }, DEFAULTS[1], DEFAULTS[2]]);
  assert.ok(rows.every((r) => Object.keys(r).sort().join() === "label,value"), "no icons in stored data");
});

test("AboutSection renders the parsed settings, not a hardcoded array", () => {
  const src = read("../src/components/public/AboutSection.jsx");
  assert.match(src, /parseAboutStats\(settings\.about_stats\)/);
  assert.doesNotMatch(src, /const STATS = \[/);
  assert.doesNotMatch(src, /17000/);
});

test("the admin Stat Band editor writes the complete array and is not seeded in defaults", () => {
  const src = read("../src/components/admin/SiteSettingsManager.jsx");
  assert.match(src, /<StatBandEditor value=\{draft\.about_stats\} onChange=\{\(next\) => update\("about_stats", next\)\}/);
  // The editor maps over ALL slots on every edit — never a sparse write.
  const editor = src.match(/function StatBandEditor[\s\S]*?\n}\n/)[0];
  assert.match(editor, /const complete = ABOUT_STAT_SLOTS\.map\(/);
  assert.match(editor, /onChange\(complete\)/);
  // The whole draft is sent on save; seeding about_stats before migration 0042
  // has run would break EVERY settings save.
  const defaults = src.match(/const defaults = \{[\s\S]*?\n\};/)[0];
  assert.doesNotMatch(defaults, /about_stats/);
});

test("a rejected settings save is reported, not silent", () => {
  const src = read("../src/components/admin/SiteSettingsManager.jsx");
  const mutation = src.match(/const saveMutation = useMutation\(\{[\s\S]*?\n {2}\}\);/)[0];
  assert.match(mutation, /onError:/);
  assert.match(mutation, /describeSettingsSaveError\(error\)/);
  assert.match(mutation, /variant: "destructive"/);
});

test("a missing about_stats column maps to 'run migration 0042'", () => {
  const pgrst = { message: "Could not find the 'about_stats' column of 'site_settings' in the schema cache", status: "PGRST204" };
  const pg = { message: 'column "about_stats" of relation "site_settings" does not exist', status: "42703" };
  for (const e of [pgrst, pg]) assert.match(describeSettingsSaveError(e), /migration 0042/);
  assert.equal(describeSettingsSaveError({ message: "permission denied" }), "permission denied");
  assert.match(describeSettingsSaveError({}), /could not be saved/);
});

test("migration 0042 adds the column and appends it LAST to the public view", () => {
  const sql = read("../supabase/migrations/0042_about_stats.sql");
  assert.match(sql, /alter table public\.site_settings\s+add column if not exists about_stats jsonb not null default '\[\]'::jsonb;/);
  assert.match(sql, /grant select on public\.site_settings_view to anon, authenticated, service_role;/);

  // CREATE OR REPLACE VIEW raises 42P16 if existing columns move, and a stale
  // rebuild silently drops newer ones. The previous definition's columns must
  // come first, in order, with about_stats appended at the end.
  const cols = (file) => {
    const body = read(file).split(/create or replace view public\.site_settings_view as\s*SELECT/)[1].split(/\bFROM site_settings/)[0];
    const out = []; let depth = 0, cur = "";
    for (const ch of body) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
    }
    out.push(cur);
    return out.map((c) => { c = c.trim(); const m = c.match(/\bAS\s+(\w+)$/i); return m ? m[1] : c; });
  };
  const prev = cols("../supabase/migrations/0034_footer_polish.sql");
  const next = cols("../supabase/migrations/0042_about_stats.sql");
  assert.equal(prev.length, 76);
  assert.deepEqual(next.slice(0, -1), prev);
  assert.equal(next.at(-1), "about_stats");
  // Admin-only columns stay masked for the public.
  assert.match(read("../supabase/migrations/0042_about_stats.sql"), /WHEN \( SELECT is_admin\(\) AS is_admin\) THEN created_by_id/);
});
