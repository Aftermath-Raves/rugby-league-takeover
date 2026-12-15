import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const path = new URL("../src/components/public/", import.meta.url);
const read = file => readFileSync(new URL(file, path), "utf8");

function replaceGlobal(t, name, value) {
  const before = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true });
  t.after(() => {
    if (before) Object.defineProperty(globalThis, name, before);
    else delete globalThis[name];
  });
}

test("touch browsers deduplicate nested taps and persist the feedback switch", async t => {
  const pulses = [];
  const prefs = new Map();
  let changes = 0;
  let reduced = false;
  let now = 100;
  const device = new EventTarget();
  device.addEventListener("rlt-feedback-changed", () => changes++);
  device.matchMedia = () => ({ matches: reduced });
  const context = { visibilityState: "visible" };
  const touch = { maxTouchPoints: 1, vibrate: duration => pulses.push(duration), userActivation: { isActive: true } };
  replaceGlobal(t, "window", device);
  replaceGlobal(t, "document", context);
  replaceGlobal(t, "navigator", touch);
  replaceGlobal(t, "performance", { now: () => now });
  replaceGlobal(t, "localStorage", { getItem: key => prefs.get(key), setItem: (key, val) => prefs.set(key, val) });

  const feedback = await import("../src/lib/native/haptics.js?device");
  assert.equal(feedback.supportsFeedback(), true);
  assert.deepEqual(pulses, []);
  await feedback.selectionChanged();
  await feedback.lightImpact();
  now += 100;
  await feedback.mediumImpact();
  assert.deepEqual(pulses, [6, 14]);

  feedback.setFeedbackEnabled(false);
  assert.equal(changes, 1);
  await feedback.successImpact();
  const restored = await import("../src/lib/native/haptics.js?restore");
  assert.equal(restored.feedbackEnabled(), false);
  await restored.mediumImpact();
  assert.deepEqual(pulses, [6, 14]);

  restored.setFeedbackEnabled(true);
  reduced = true;
  await restored.errorImpact();
  reduced = false;
  context.visibilityState = "hidden";
  await restored.successImpact();
  context.visibilityState = "visible";
  touch.userActivation.isActive = false;
  await restored.warningImpact();
  touch.userActivation.isActive = true;
  touch.maxTouchPoints = 0;
  assert.equal(restored.supportsFeedback(), false);
  await restored.errorImpact();
  assert.deepEqual(pulses, [6, 14]);
});

test("header search and the plan action share the trip and seat destinations", () => {
  const header = read("SiteNav.jsx");
  const plan = read("MobileCommandSheet.jsx");
  for (const target of ["/forum?view=tools&tool=seats", "#travel-registration", "/account?tab=orders", "/forum?view=saved"]) {
    assert.ok(header.includes(target) && plan.includes(target), target);
  }
  assert.ok(header.includes('aria-keyshortcuts="Control+k Meta+k"'));
  assert.match(header, /event\.stopPropagation\(\);\s*results\[0\]\.click\(\)/);
  assert.match(header, /prescroll: "#travel"/);
  const layout = read("PublicLayout.jsx");
  assert.match(layout, /dockLink\("\/store"[^]+id="plan-trigger"[^]+dockLink\("\/forum"/);
});

test("background pause freezes sign effects and the observer is cleaned up", () => {
  const hero = read("HeroSection.jsx");
  assert.ok(read("BackgroundVideo.jsx").includes('new CustomEvent("rlt-background-paused"'));
  assert.match(hero, /removeEventListener\("rlt-background-paused", toggle\)/);
  assert.match(hero, /observer\?\.disconnect\(\)/);
  assert.match(hero, /motionPreference\.matches \|\| paused \|\| !visible/);
  assert.match(read("vegas-home.css"), /lights-still[^{}]*\{\s*animation-play-state:\s*paused/);
});
