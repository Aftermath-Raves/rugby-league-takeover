import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adminLinks, resolveAdminTab, lastSevenDays } from "../src/components/admin/admin-routes.js";

const read = name => readFileSync(new URL("../src/components/admin/" + name + ".jsx", import.meta.url), "utf8");

test("admin tools support bookmarked sections and safe fallback", () => {
  const tabs = [{ id: "products" }, { id: "orders" }, { id: "bar-scanner" }];
  for (const value of [undefined, null, "unknown", "constructor", ""]) {
    assert.equal(resolveAdminTab(tabs, value), tabs[0]);
  }
  assert.equal(resolveAdminTab(tabs, "bar-scanner"), tabs[2]);
  const url = new URL(adminLinks.fulfil, "https://example.test");
  assert.equal(resolveAdminTab(tabs, url.searchParams.get("tab")), tabs[1]);
  assert.equal(url.searchParams.get("filter"), "unfulfilled");
});

test("all task and search destinations name a registered tool", () => {
  const panelNames = { store: "Store", events: "Events", content: "Content", people: "People", ads: "Ads", settings: "Settings" };
  const palette = read("AdminCommandPalette");
  const destinations = [...Object.values(adminLinks), ...Array.from(palette.matchAll(/"(\/admin\/[^"]+)"/g), m => m[1])];
  for (const dest of destinations) {
    const url = new URL(dest, "https://example.test");
    const page = url.pathname.split("/")[2];
    const panel = panelNames[page];
    assert.ok(panel || page === "overview" || page === "community", dest);
    const tab = url.searchParams.get("tab");
    if (tab) assert.ok(read("panels/" + panel + "Panel").includes('id: "' + tab + '"'), dest);
    const section = url.searchParams.get("section");
    if (section) assert.ok(read("SiteSettingsManager").includes('id: "' + section + '"'), dest);
    const filter = url.searchParams.get("filter");
    if (filter) assert.ok(read(page === "store" ? "OrdersManager" : "ForumManager").includes('key: "' + filter + '"'), dest);
  }
  assert.equal(adminLinks.exports, "/admin/overview#exports");
  assert.ok(read("panels/OverviewPanel").includes('id="exports"'));
});

test("overview charts show seven consecutive local days with gaps and current dates first in the input", () => {
  const now = new Date(2026, 0, 3, 18);
  const row = (year, month, date, amount) => ({
    created_date: new Date(year, month, date, 12).toISOString(), amount,
  });
  const rows = [
    row(2026, 0, 3, 0.1), row(2026, 0, 3, 0.2), row(2025, 11, 31, 50),
    row(2025, 11, 28, 10), row(2025, 11, 27, 100), row(2025, 0, 3, 250),
    { created_date: "invalid", amount: 90 },
  ];
  const series = lastSevenDays(rows, "Sales", r => r.amount, now);
  assert.deepEqual(series.map(r => r.Sales), [10, 0, 0, 50, 0, 0, 0.3]);
  assert.deepEqual(lastSevenDays([], "Signups", () => 1, now).map(r => r.Signups), Array(7).fill(0));
});
