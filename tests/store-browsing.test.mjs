import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const store = readFileSync(new URL("../src/pages/Store.jsx", import.meta.url), "utf8");
const merch = readFileSync(new URL("../src/components/public/MerchSection.jsx", import.meta.url), "utf8");

test("home previews use published products and open the store without replacing payment parameters", () => {
  assert.match(merch, /product\.is_active !== false/);
  assert.match(merch, /\/store\?product=.*encodeURIComponent\(product\.id\)/);
  assert.match(store, /const next = new URLSearchParams\(searchParams\)/);
  assert.match(store, /next\.delete\("product"\)/);
  assert.match(store, /next\.delete\("cart"\)/);
  assert.match(store, /setSearchParams\(next, \{ replace: true \}\)/);
});

test("shop keeps stock counts private by default even on the size selector", () => {
  assert.match(store, /showStockNumbers && <small>\{variant\.stock_quantity\} left/);
  assert.doesNotMatch(store, /\$\{sizeStock\} left/);
  assert.doesNotMatch(store, /showHotBadge|showNewBadge/);
});

test("a paused or refreshing catalogue cannot remove saved cart lines or consume product links", () => {
  assert.match(store, /isPending: productsPending/);
  assert.match(store, /isPaused: productsPaused/);
  assert.match(store, /const catalogueReady = appParams\.hasBase44Config && !productsPending && !productsFetching && !productsPaused && !productsFailed/);
  assert.ok(store.includes("if (!catalogueReady || cart.length === 0) return;"));
  assert.ok(store.includes("if (!cartRequested && (!productId || !catalogueReady)) return;"));
  assert.ok(store.includes("[catalogueReady, visibleProducts, cart]"));
});

test("the client respects the checkout line limit without silently discarding extra sizes", () => {
  const checkout = readFileSync(new URL("../supabase/functions/createCheckout/index.ts", import.meta.url), "utf8");
  const limit = checkout.match(/const MAX_CHECKOUT_LINE_ITEMS = (\d+)/)?.[1];
  assert.ok(limit);
  assert.ok(store.includes(`const MAX_CART_LINES = ${limit};`));
  assert.ok(store.includes("cart.length >= MAX_CART_LINES && !cart.some(item => item.cartItemId === cartItemId)"));
  assert.ok(store.includes("parsed.slice(0, MAX_CART_LINES * 2)"));
  assert.ok(store.includes("if (cart.length === 0 || overLineLimit ||"));
});

test("cart recovery and size selection respect availability", () => {
  assert.match(store, /const \[selectedSize, setSelectedSize\] = useState\(""\)/);
  assert.match(store, /const remaining = Math\.max\(0, getMaximumQuantity\(product, selectedSize\) - inCart\)/);
  assert.match(store, /Math\.min\(item\.quantity \+ amount, maxQuantity\)/);
});

test("products and cart share a modal portal above fixed navigation", () => {
  assert.match(store, /<Dialog\.Portal>/);
  assert.equal(store.match(/<Dialog\.Content\b/g)?.length, 2);
  assert.match(store, /aria-label="Jump to checkout section"/);
  assert.match(store, /awaitingRate \? "Before shipping" : "Total"/);
});

test("photo navigation is usable without a swipe and zoom preserves ordinary scrolling", () => {
  assert.match(store, /aria-label="Previous photo"/);
  assert.match(store, /aria-label="Next photo"/);
  assert.match(store, /onTouchEnd=\{handleSwipe\}/);
  assert.match(store, /if \(!multiple \|\| zoomed \|\| !origin/);
  assert.match(store, /"ArrowRight" && event\.key !== "ArrowLeft"/);
  assert.match(store, /"Zoom out" : "Zoom in"/);
});

test("catalogue layouts show the same filtered products and respect motion preferences", () => {
  const css = readFileSync(new URL("../src/pages/store.css", import.meta.url), "utf8");
  assert.match(store, /aria-label="Grid view" aria-pressed=\{!compact\}/);
  assert.match(store, /aria-label="List view" aria-pressed=\{compact\}/);
  assert.match(store, /data-layout=\{compact \? "list" : "grid"\}/);
  assert.equal(store.match(/filteredProducts\.map\(/g)?.length, 1);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*animation-timeline: view\(\)/);
  assert.match(merch, /prefers-reduced-motion: reduce/);
});
