import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canonicalizeShareUrl } from "../src/lib/native/share.js";

const read = (path) => readFileSync(new URL(`../src/${path}.jsx`, import.meta.url), "utf8");

test("news links point to the individual story on the public web origin", () => {
  const section = read("components/public/NewsSection");
  const page = read("pages/News");
  const storyId = "news-15";
  assert.equal(
    canonicalizeShareUrl(`/news?story=${storyId}`, { canonicalOrigin: "https://example.org" }),
    "https://example.org/news?story=news-15"
  );
  assert.ok(section.includes("/news?story=${encodeURIComponent(active.id)}"));
  assert.ok(page.includes('params.get("story")'));
  assert.ok(page.includes("id: storyId, is_published: true"));
  assert.ok(page.includes('["news", "archive"]'), "the 20-item home cache must not limit the 50-item archive");
  assert.ok(section.includes('navigate("/#travel")'), "the standalone news page has no travel section");
});

test("reader and gallery support a keyboard trip from an opener and back", () => {
  for (const path of ["components/public/PublicDetailSheet", "pages/Gallery"]) {
    const src = read(path);
    assert.ok(src.includes("<Dialog.Content"));
    assert.ok(src.includes("<Dialog.Title"));
    assert.ok(src.includes("<Dialog.Close"));
    assert.ok(src.includes("onCloseAutoFocus"));
    assert.ok(src.includes("preventScroll: true"));
  }
  const gallery = read("pages/Gallery");
  assert.ok(gallery.includes('event.target.tagName === "VIDEO"'), "leave native media seek keys intact");
  assert.ok(gallery.includes("onClick={() => onSelect(n)}"), "thumbnails change the selected media");
  assert.ok(gallery.includes('aria-haspopup="dialog"'));
});

test("FAQ shortcuts lead to real pages and search covers answer text", () => {
  const page = read("pages/Faq");
  for (const url of ["/#travel", "/#events", "/store", "/forum"]) assert.ok(page.includes(`to: "${url}"`));
  assert.ok(page.includes("[question, answer]"));
  assert.ok(page.includes('faq.category === "general"'));
});

test("hover previews respect motion, connection and playback preferences", () => {
  const gallery = read("pages/Gallery");
  const preview = gallery.slice(gallery.indexOf("const preview ="), gallery.indexOf("video.current.play()"));
  for (const guard of ["navigator.connection?.saveData", "(hover: hover)", "(prefers-reduced-motion: no-preference)", "rlt_bg_video_paused", "video.current.muted = true"]) {
    assert.ok(preview.includes(guard), guard);
  }
  assert.ok(gallery.includes("onPointerLeave={stopPreview}"));
  assert.ok(gallery.includes("event.currentTarget.currentTime >= 4"));
});

test("policy navigation follows the reading position without pulling the document", () => {
  const page = read("components/public/LegalPage");
  assert.ok(page.includes('aria-current={active === id ? "location" : undefined}'));
  assert.ok(page.includes("rail.scrollTop"));
  assert.ok(page.includes("cancelAnimationFrame(frame)"));
});
