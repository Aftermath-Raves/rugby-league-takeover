import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = name => readFileSync(new URL("../src/components/public/" + name, import.meta.url), "utf8");

test("the fixed header opens the actual cart and provides a slot for video controls", () => {
  const header = read("SiteNav.jsx");
  assert.match(header, /to="\/store\?cart=open"[^>]*aria-label="View shopping cart"/);
  assert.ok(header.includes('id="rlt-film-control"'));
  const video = read("BackgroundVideo.jsx");
  assert.ok(video.includes('document.getElementById("rlt-film-control")'));
  assert.ok(video.includes("slot ? createPortal(children, slot) : children"));
});

test("fan shortcuts point at specific destinations and the planner works from other pages", () => {
  const plan = read("MobileCommandSheet.jsx");
  for (const link of ["/account?tab=interest", "/account?tab=orders", "/store?cart=open",
    "/forum?view=saved", "/forum?compose=1", "/forum?view=tools&tool=seats", "#matchups", "#travel-registration"]) {
    assert.ok(plan.includes('"' + link + '"'), link);
  }
  assert.ok(plan.includes("Dialog.Title"));
  assert.ok(plan.includes("onCloseAutoFocus"));
  assert.ok(read("PublicLayout.jsx").includes('prescroll: "#travel"'));
});

test("the hero and trip planner use the same nested registration target", () => {
  const hero = read("HeroSection.jsx");
  assert.ok(hero.includes('href="#travel-registration"'));
  assert.ok(hero.includes('prescroll: "#travel"'));
  assert.ok(read("TravelSection.jsx").includes('id="travel-registration"'));
  assert.ok(hero.includes("settings.hero_title"));
  assert.ok(hero.includes("settings.hero_button_label"));
  assert.ok(hero.includes("settings.hero_eyebrow_visible !== false"));
});
