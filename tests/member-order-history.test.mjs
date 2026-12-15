import test from "node:test";
import assert from "node:assert/strict";
import { orderView, visibleOrders } from "../src/components/account/order-history.js";

const pickup = { id: "abc123", status: "paid", fulfilment_method: "pickup", line_items: [{ name: "Away jersey" }] };
const shipped = { id: "000456", status: "shipped", tracking_number: "AU700", carrier: "AusPost" };

test("order search combines collection and case-insensitive text without changing order", () => {
  const orders = [shipped, pickup];
  assert.deepEqual(visibleOrders(orders, "  JErsEy ", true), [pickup]);
  assert.deepEqual(visibleOrders(orders, "#ABC123", false), [pickup]);
  assert.deepEqual(visibleOrders(orders, "au700", true), []);
  assert.deepEqual(visibleOrders(orders, "au700", false), [shipped]);
  assert.deepEqual(visibleOrders(orders, "  ", false), [shipped, pickup]);
});

test("pickup history does not imply shipping or redemption without evidence", () => {
  assert.equal(orderView(pickup).showShipping, false);
  assert.equal(orderView(shipped).showShipping, true);
  assert.equal(orderView({ ...pickup, status: "completed" }).label, "Completed");
  const redeemed = { ...pickup, pass_redeemed_at: "2026-03-01" };
  assert.equal(orderView(redeemed).label, "Collected");
  for (const status of ["pending", "cancelled", "refunded", "partially_refunded"]) {
    assert.equal(orderView({ ...redeemed, status }).paid, false);
    assert.equal(orderView({ ...redeemed, status }).label, null);
  }
});
