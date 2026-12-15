import assert from "node:assert/strict";
import test from "node:test";
import { dashboardExport, reportingAds, reportingSponsors } from "./admin-data.js";

test("dashboard downloads remain independent and never include stale or unfinished rows", () => {
  const success = { isSuccess: true, data: [{ id: 5 }] };
  const outage = { ...success, isError: true };
  assert.deepEqual(dashboardExport(success, "orders").rows, success.data);
  for (const query of [undefined, outage, { ...success, isFetching: true }, { ...success, isPaused: true },
    { ...success, isPending: true }, { ...success, isPlaceholderData: true }, { ...success, data: [] }]) {
    const result = dashboardExport(query, "forumPosts");
    assert.equal(result.rows.length, 0);
    assert.ok(result.reason);
  }
});

test("even a larger cached query respects each dashboard download limit", () => {
  const source = { isSuccess: true, data: Array.from({ length: 1100 }, (_, id) => ({ id })) };
  for (const [key, limit] of [["orders", 1000], ["registrations", 1000], ["forumPosts", 200]]) {
    assert.deepEqual(dashboardExport(source, key), { limit, rows: source.data.slice(0, limit), reason: "" });
  }
});

test("campaign reporting preserves server counters and resolves sponsor names for both widgets", () => {
  const [ad] = reportingAds([{ sponsor_id: "rw", is_active: true, impression_count: 0, click_count: 3,
    price_per_month: 290, ab_variants: [{ label: "A" }] }]);
  assert.equal(ad.impression_count, 0);
  assert.equal(ad.click_count, 3);
  assert.equal(ad.price_per_month, 290);
  assert.equal(ad.ab_variants[0].label, "A");
  assert.equal(reportingAds([{ is_active: "false" }])[0].is_active, false);
  const [sponsor] = reportingSponsors([null, { id: "rw", company_name: "Test sponsor", brand_color: "#fedcba" }]);
  assert.equal(sponsor.id, ad.sponsor_id);
  assert.equal(sponsor.name, "Test sponsor");
  assert.equal(sponsor.company, "Test sponsor");
  assert.equal(sponsor.brand_color, "#fedcba");
  assert.deepEqual(reportingSponsors(null), []);
});
