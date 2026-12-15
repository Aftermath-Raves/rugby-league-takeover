import test from "node:test";
import assert from "node:assert/strict";
import { readAdminPins, toggleAdminPin, moveAdminFocus, MAX_PINS } from "../src/components/admin/admin-navigation.js";

const tools = ["/admin/content", "/admin/store?tab=orders", "/admin/people", "/admin/settings", "/admin/overview", "refresh"];
const catalogue = tools.map(path => ({ path }));

test("admin pins discard stale links, duplicates, invalid values and non-navigation actions", () => {
  const saved = JSON.stringify([null, "refresh", "https://example.org", "/admin/retired", tools[1], tools[1], tools[0]]);
  assert.deepEqual(readAdminPins(saved, catalogue), [tools[1], tools[0]]);
  for (const value of ["broken", null, "{}", "[]"]) assert.deepEqual(readAdminPins(value, catalogue), []);
  assert.deepEqual(readAdminPins(JSON.stringify(tools), catalogue), tools.slice(0, MAX_PINS));
});

test("pinning an extra tool never replaces an existing shortcut", () => {
  const pins = tools.slice(0, MAX_PINS);
  assert.equal(toggleAdminPin(pins, tools[4]), pins);
  const removed = toggleAdminPin(pins, tools[1]);
  assert.deepEqual(removed, [tools[0], tools[2], tools[3]]);
  assert.deepEqual(toggleAdminPin(removed, tools[4]), [...removed, tools[4]]);
  assert.deepEqual(toggleAdminPin([], "refresh"), []);
});

test("arrow keys move focus between admin links without opening a destination", () => {
  let focused = null;
  const items = Array.from({ length: 4 }, (_, i) => ({ focus: () => { focused = i; } }));
  const check = (index, key, expected, flags) => {
    focused = null;
    let prevented = false;
    moveAdminFocus({
      key, ...flags, currentTarget: { querySelectorAll: () => items }, target: items[index],
      preventDefault: () => { prevented = true; },
    });
    assert.equal(focused, expected);
    assert.equal(prevented, expected !== null);
  };
  check(0, "ArrowUp", 3);
  check(3, "ArrowRight", 0);
  check(2, "ArrowLeft", 1);
  check(2, "ArrowDown", 3);
  check(1, "Home", 0);
  check(1, "End", 3);
  check(1, "ArrowRight", null, { metaKey: true });
  check(1, "Tab", null);
  check(1, "Enter", null);
});
