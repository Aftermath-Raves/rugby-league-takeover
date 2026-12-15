import React, { useState, useEffect, useMemo, useCallback } from "react";
import AdSlot from "@/components/ads/AdSlot";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import "./store.css";
import {
  ShoppingCart, 
  ShoppingBag, 
  Plus, 
  Minus, 
  Trash2, 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle,
  Sparkles,
  ShoppingBag as BagIcon,
  ChevronRight,
  ChevronLeft,
  ZoomIn,
  ZoomOut,
  LayoutGrid,
  List,
  Images,
  RotateCcw,
  User,
  Mail,
  CreditCard,
  Search,
  Bell,
  ArrowUpRight,
  Rocket,
  Info,
  Lock,
  Truck,
  Ruler,
  MapPin,
  Tag,
  X
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { useAuth } from "@/lib/AuthContext";
import StoreFaq from "@/components/public/StoreFaq";
import BackgroundVideo, { DEFAULT_BACKGROUND_VIDEO_SOURCES } from "@/components/public/BackgroundVideo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { openExternalUrl } from "@/lib/native/open-external";
import { isNativeApp } from "@/lib/native/native-env";
import { lightImpact, mediumImpact, selectionChanged } from "@/lib/native/haptics";
import { hideBrokenImage } from "@/lib/img-fallback";
import { orderTotals, freeShippingThresholdAud, toCents, fromCents, shippingModeSettings, computeFlatShippingCents } from "@/lib/money-rules";
import {
  clearCheckoutRequestId,
  getOrCreateCheckoutRequestId,
  scrollCheckoutFieldIntoView,
  trustedCheckoutName,
} from "@/lib/store-checkout";

const PENDING_CHECKOUT_SESSION_KEY = "rlt_pending_checkout_session";
const STRIPE_CHECKOUT_SESSION_ID_PATTERN = /^cs_(?:test|live)_[A-Za-z0-9_]{10,}$/;

function isAvailable(product) {
  if (product.coming_soon || !(Number(product.stock_quantity) > 0)) return false;
  const sizes = normalizeSizeVariants(product.sizes);
  return !sizes.length || sizes.some(variant => variant.stock_quantity > 0);
}

function ProductStock({ product, showStockNumbers = false }) {
  const stock = Number(product.stock_quantity);
  const available = isAvailable(product);
  const [label, tone] = product.coming_soon
    ? ["Coming soon", "text-accent"]
    : !available
      ? ["Sold out", "text-slate-400"]
      : stock <= 5
        ? [showStockNumbers ? `Only ${stock} left` : "Low stock", "text-amber-300"]
        : [showStockNumbers ? `${stock} in stock` : "In stock", "text-emerald-300"];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}

const ProductCard = React.memo(function ProductCard({ product, addToCart, cart, onOpenQuickView, showStockNumbers = false }) {
  const alternate = product.image_url && product.image_url_2 && product.image_url !== product.image_url_2;
  const showDetails = () => { lightImpact(); onOpenQuickView(product); };
  const hasSizes = normalizeSizeVariants(product.sizes).length > 0;
  const available = isAvailable(product);
  const inCart = cart.filter(item => item.id === product.id).reduce((sum, item) => sum + item.quantity, 0);
  const limitReached = !hasSizes && inCart >= getMaximumQuantity(product);
  const action = product.coming_soon ? "Notify me" : !available ? "View details" :
    hasSizes ? "Select size" : limitReached ? "View details" : "Add to cart";
  const Icon = product.coming_soon ? Bell : available && !hasSizes && !limitReached ? Plus : ArrowUpRight;

  return (
    <article className="gear-card">
      <button
        type="button"
        className="gear-photo"
        aria-label={`View ${product.name}`}
        onClick={showDetails}
      >
        {product.image_url || product.image_url_2 ? (
          <img
            src={product.image_url || product.image_url_2}
            alt=""
            loading="lazy"
            onError={hideBrokenImage}
            decoding="async"
          />
        ) : (
          <ShoppingBag className="h-10 w-10 stroke-1 text-muted-foreground" />
        )}
        {alternate && (
          <img
            src={product.image_url_2} alt="" loading="lazy" decoding="async"
            className="gear-alternate" onError={hideBrokenImage}
          />
        )}
        {inCart > 0 && <span className="gear-bag-count"><CheckCircle2 size={13} /> {inCart} in cart</span>}
        <span className="gear-preview" aria-hidden="true">
          {alternate ? <><Images size={15} /> 2</> : <ArrowUpRight size={16} />}
        </span>
      </button>
      <div className="gear-copy">
        {product.category && <p className="gear-type">{product.category}</p>}
        <h2>
          <button onClick={showDetails}>{product.name}</button>
        </h2>
        {product.description && <p className="gear-excerpt">{product.description}</p>}
        <button type="button" className="gear-more" onClick={showDetails}>
          View details <ArrowUpRight size={15} />
        </button>
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 pt-3">
          <span className="gear-price">${Number(product.price_aud || 0).toFixed(2)} <small>AUD</small></span>
          <ProductStock product={product} showStockNumbers={showStockNumbers} />
        </div>
        <Button
          type="button"
          variant={available && !limitReached ? "default" : "outline"}
          onClick={() => hasSizes || !available || limitReached ? onOpenQuickView(product) : addToCart(product)}
          className="mt-3 h-11 w-full gap-1.5 px-2 text-xs font-bold"
          aria-label={`${action} for ${product.name}`}
        >
          <Icon className="h-4 w-4" /> {action}
        </Button>
      </div>
    </article>
  );
});

function ReleaseForm({ product, user, onSubscribeRelease }) {
  const [email, setEmail] = useState(user?.email || "");
  const [status, setStatus] = useState("idle");
  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus("saving");
    try {
      const ok = await onSubscribeRelease(product, email.trim());
      setStatus(ok ? "saved" : "error");
    } catch {
      setStatus("error");
    }
  };

  return status === "saved" ? (
    <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
      <CheckCircle2 size={18} /> Release alert saved
    </p>
  ) : (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor="release-email" className="text-sm font-bold">Email me when this drops</label>
      <div className="flex gap-2">
        <Input
          id="release-email"
          type="email"
          required
          autoComplete="email"
          placeholder="Email address"
          value={email}
          onChange={event => setEmail(event.target.value)}
          className="h-11 min-w-0 flex-1"
        />
        <Button type="submit" disabled={status === "saving"} className="h-11 gap-2">
          <Bell size={16} /> {status === "saving" ? "Saving…" : "Notify me"}
        </Button>
      </div>
      {status === "error" && <p role="alert" className="text-sm text-rose-300">Couldn’t save this alert. Please try again.</p>}
    </form>
  );
}

/* ── apparel sizing options and descriptions ── */
function normalizeSizeVariants(raw) {
  if (!raw || !Array.isArray(raw) || raw.length === 0) return [];
  return raw
    .map(v => typeof v === "string" ? { size: v, stock_quantity: 0 } : v)
    .map(v => ({
      ...v,
      size: String(v?.size || "").trim(),
      stock_quantity: Math.max(0, Math.floor(Number(v?.stock_quantity) || 0)),
    }))
    .filter(v => v.size !== "");
}

function getMaximumQuantity(product, size) {
  const total = Math.max(0, Math.floor(Number(product?.stock_quantity) || 0));
  const variants = normalizeSizeVariants(product?.sizes);
  if (variants.length === 0) return Math.min(total, 20);
  const variant = variants.find((entry) => entry.size === String(size || "").trim());
  if (!variant) return 0;
  return Math.min(total, variant.stock_quantity, 20);
}

// Match createCheckout's 20 distinct product/size lines. Older versions
// accepted extra lines and silently dropped them on reload.
const MAX_CART_LINES = 20;

function loadStoredCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem("rlt_cart") || "[]");
    if (!Array.isArray(parsed)) return [];
    // Allow the same bounded input as createCheckout so buyers with an old
    // oversized cart can choose what to remove before submitting it.
    return parsed.slice(0, MAX_CART_LINES * 2).flatMap((item) => {
      const id = String(item?.id || "").trim();
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(item?.quantity) || 1)));
      if (!id) return [];
      const size = String(item?.size || "").trim();
      return [{
        cartItemId: `${id}${size ? `-${size}` : ""}`,
        id,
        name: String(item?.name || "Merch item").slice(0, 160),
        price_aud: Math.max(0, Number(item?.price_aud) || 0),
        image_url: String(item?.image_url || "").slice(0, 2000),
        stock_quantity: Math.max(0, Math.floor(Number(item?.stock_quantity) || 0)),
        shipping_required: item?.shipping_required !== false,
        // Must survive the round-trip: the reconciliation effect compares this
        // field strictly, and undefined !== null flagged every restored cart as
        // "changed" — showing a false "items were removed" warning on load.
        flat_shipping_aud: Number.isFinite(Number(item?.flat_shipping_aud)) ? Number(item.flat_shipping_aud) : null,
        max_quantity: Math.max(1, Math.min(20, Math.floor(Number(item?.max_quantity) || 20))),
        quantity,
        size: size || undefined,
      }];
    });
  } catch {
    return [];
  }
}

// The gallery keeps both photos mounted for a crossfade. Zoom uses a
// native scroll area so fingers, trackpads and arrow keys can pan the photo.
function ProductGallery({ product }) {
  const gallery = [...new Set([product.image_url, product.image_url_2].filter(Boolean))];
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const touchStart = React.useRef(null);
  const viewport = React.useRef(null);
  const active = gallery[index] ? index : 0;
  const multiple = gallery.length > 1;

  const select = (next) => {
    if (next === active) return;
    selectionChanged();
    setZoomed(false);
    setIndex(next);
  };

  const toggleZoom = () => {
    selectionChanged();
    setZoomed(current => !current);
  };

  React.useLayoutEffect(() => {
    const frame = viewport.current;
    if (!frame || !zoomed) return;
    frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
    frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
    frame.focus({ preventScroll: true });
  }, [zoomed]);

  const move = direction => select((active + direction + gallery.length) % gallery.length);
  const handleKey = event => {
    if (zoomed || !multiple) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  };
  const handleSwipe = event => {
    const origin = touchStart.current;
    touchStart.current = null;
    if (!multiple || zoomed || !origin || event.touches.length > 0) return;
    const dx = event.changedTouches[0].clientX - origin.clientX;
    const dy = event.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
  };

  if (!gallery.length) {
    return <div className="gear-art"><ShoppingBag className="h-12 w-12 stroke-1 text-slate-400" /></div>;
  }
  return (
    <section className="gear-gallery" aria-label="Product photos" onKeyDown={handleKey}>
      <div className="gear-art">
        <div
          className="gear-viewport"
          ref={viewport}
          data-zoom={zoomed}
          role="group"
          tabIndex={zoomed ? 0 : -1}
          aria-label={zoomed ? "Enlarged photo. Scroll to pan." : "Photo viewer"}
          onTouchStart={event => { touchStart.current = event.touches.length === 1 ? event.touches[0] : null; }}
          onTouchCancel={() => { touchStart.current = null; }}
          onTouchEnd={handleSwipe}
        >
          <div className="gear-images">
            {gallery.map((image, i) => (
              <img
                key={image}
                src={image}
                alt={`${product.name}, photo ${i + 1}`}
                aria-hidden={i !== active}
                decoding="async"
                draggable={false}
                onError={hideBrokenImage}
              />
            ))}
          </div>
        </div>
        <button
          type="button" className="gear-zoom"
          aria-label={zoomed ? "Zoom out" : "Zoom in"}
          onClick={toggleZoom}
        >
          {zoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
        </button>
      </div>
      {multiple && (
        <div className="gear-filmstrip">
          <button type="button" className="gear-step" onClick={() => move(-1)} aria-label="Previous photo">
            <ChevronLeft size={17} />
          </button>
          {gallery.map((image, i) => (
            <button
              key={image}
              type="button"
              onClick={() => select(i)}
              aria-pressed={i === active}
              className="gear-thumb"
              aria-label={`View product photo ${i + 1}`}
            >
              <img src={image} alt="" decoding="async" onError={hideBrokenImage} className="h-full w-full object-cover" />
            </button>
          ))}
          <button type="button" className="gear-step" onClick={() => move(1)} aria-label="Next photo">
            <ChevronRight size={17} />
          </button>
          <span className="sr-only" role="status">Photo {active + 1} of {gallery.length}</span>
        </div>
      )}
    </section>
  );
}

function ProductQuickViewModal({ product, onClose, addToCart, cart, showStockNumbers = false, user, onSubscribeRelease }) {
  const [quantity, setQuantity] = useState(1);
  const variants = normalizeSizeVariants(product.sizes);
  const hasSizes = variants.length > 0;
  const [selectedSize, setSelectedSize] = useState("");
  const available = isAvailable(product);
  const needsSize = hasSizes && !selectedSize;
  const inCart = cart.find(item => item.id === product.id && (item.size || "") === selectedSize)?.quantity || 0;
  const remaining = Math.max(0, getMaximumQuantity(product, selectedSize) - inCart);
  const amount = Math.min(remaining, quantity);

  const handleAdd = () => {
    if (needsSize) {
      document.querySelector("#gear-sizes button:enabled")?.focus();
      return;
    }
    if (!amount) return;
    addToCart(product, selectedSize || undefined, amount);
  };

  return (
    <Dialog.Content
      className="gear-dialog gear-detail"
      aria-describedby={undefined}
      onCloseAutoFocus={event => event.preventDefault()}
    >
      <div className="gear-head">
        <Dialog.Title className="gear-type"><span className="sr-only">{product.name} · </span>{product.category || "Official supporter gear"}</Dialog.Title>
        <button onClick={onClose} className="gear-close" aria-label="Close product details"><X size={18} /></button>
      </div>
      <div className="gear-scroll ios-scroll cmd-scrollbar">
        <div className="grid gap-5 md:grid-cols-[1fr_1.1fr] md:gap-7">
          <ProductGallery product={product} />
          <div className="min-w-0">
            <h2 className="font-display text-3xl uppercase leading-tight">{product.name}</h2>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="gear-price">${Number(product.price_aud || 0).toFixed(2)} <small>AUD</small></span>
              <ProductStock product={product} showStockNumbers={showStockNumbers} />
            </div>
            {hasSizes && available && (
              <fieldset id="gear-sizes" className="mt-5 border-t border-border pt-4">
                <legend className="float-left mb-3 w-full text-sm font-semibold">
                  Select size {selectedSize && <span className="ml-1 text-accent">{selectedSize}</span>}
                </legend>
                <div className="clear-both flex flex-wrap gap-2">
                  {variants.map(variant => (
                    <button
                      type="button"
                      className="gear-size"
                      key={variant.size}
                      aria-pressed={selectedSize === variant.size}
                      disabled={!variant.stock_quantity}
                      onClick={() => { if (selectedSize !== variant.size) selectionChanged(); setSelectedSize(variant.size); setQuantity(1); }}
                    >
                      {variant.size}
                      {!variant.stock_quantity
                        ? <span className="sr-only"> sold out</span>
                        : showStockNumbers && <small>{variant.stock_quantity} left</small>}
                    </button>
                  ))}
                </div>
                <details className="mt-2">
                  <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-accent">Size guide</summary>
                  <StoreSizeGuide compact />
                </details>
              </fieldset>
            )}
            {product.description && <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-200">{product.description}</p>}
            {product.details && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">{product.details}</p>}
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-3 text-xs font-semibold text-muted-foreground">
              <Link className="py-2 underline underline-offset-4 hover:text-accent" to="/shipping">Shipping</Link>
              <Link className="py-2 underline underline-offset-4 hover:text-accent" to="/refunds">Returns &amp; refunds</Link>
            </div>
          </div>
        </div>
      </div>
      <div className="gear-detail-footer">
        {product.coming_soon ? (
          <ReleaseForm product={product} user={user} onSubscribeRelease={onSubscribeRelease} />
        ) : available ? (
          <div className="flex items-center gap-3">
            {!needsSize && remaining > 0 && (
              <div className="inline-flex items-center overflow-hidden rounded-lg border border-border">
                <button aria-label="Decrease quantity" disabled={amount <= 1} onClick={() => { selectionChanged(); setQuantity(amount - 1); }}><Minus size={16} /></button>
                <span className="min-w-6 text-center font-bold tabular-nums">{amount}</span>
                <button aria-label="Increase quantity" disabled={amount >= remaining} onClick={() => { selectionChanged(); setQuantity(amount + 1); }}><Plus size={16} /></button>
              </div>
            )}
            <Button onClick={handleAdd} disabled={!needsSize && !remaining} className="min-h-12 h-auto flex-1 flex-wrap gap-x-2 gap-y-0 whitespace-normal px-2 text-sm font-bold">
              {needsSize ? "Choose a size" : !remaining ? "Limit reached in cart" : (
                <>Add to cart <span className="tabular-nums">${(Number(product.price_aud || 0) * amount).toFixed(2)} AUD</span></>
              )}
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={onClose} className="min-h-11 w-full">Sold out · Back to shop</Button>
        )}
      </div>
    </Dialog.Content>
  );
}

function SkeletonLoader() {
  return (
    <div className="gear-grid" role="status">
      <span className="sr-only">Loading supporter gear…</span>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="gear-card animate-pulse">
          <div className="aspect-square bg-white/5" />
          <div className="space-y-4 p-4">
            <div className="h-6 w-3/4 rounded bg-white/10" />
            <div className="h-5 w-1/3 rounded bg-white/10" />
            <div className="h-11 rounded bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function StoreSizeGuide({ compact = false }) {
  const rows = [
    { size: "S", chest: "92-97 cm", fit: "Slim supporter fit" },
    { size: "M", chest: "98-103 cm", fit: "Regular match-day fit" },
    { size: "L", chest: "104-109 cm", fit: "Regular relaxed fit" },
    { size: "XL", chest: "110-116 cm", fit: "Relaxed travel fit" },
    { size: "2XL", chest: "117-123 cm", fit: "Roomy supporter fit" },
  ];
  return (
    <section id={compact ? undefined : "sizing"} className={compact ? "gear-fit compact" : "gear-fit"} aria-label="Apparel size guide">
      {!compact && (
        <h2 className="mb-2 flex items-center gap-2 font-display text-2xl uppercase">
          <Ruler className="h-5 w-5 text-accent" /> Size guide
        </h2>
      )}
      <p className="text-sm leading-5 text-muted-foreground">Compare your chest measurement with our general apparel guide. For a looser fit, go up one size.</p>
      <dl>
        {rows.map(row => (
          <div key={row.size}>
            <dt>{row.size}</dt>
            <dd>{row.chest}</dd>
            {!compact && <dd>{row.fit}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Main Store Component ── */
export default function Store() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [cart, setCart] = useState(loadStoredCart);
  const [lineLimitReached, setLineLimitReached] = useState(false);
  const overLineLimit = cart.length > MAX_CART_LINES;
  const { user } = useAuth();
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutName, setCheckoutName] = useState("");
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [cartViewport, setCartViewport] = useState(null);
  const [pendingCheckoutSessionId, setPendingCheckoutSessionId] = useState(() => {
    try {
      return localStorage.getItem(PENDING_CHECKOUT_SESSION_KEY) || "";
    } catch {
      return "";
    }
  });
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState("featured");
  const [compact, setCompact] = useState(false);
  const changeView = (next) => {
    if (next === compact) return;
    selectionChanged();
    setCompact(next);
  };
  const [quickViewId, setQuickViewId] = useState(null);
  const opener = React.useRef(null);
  const [showCartShortcut, setShowCartShortcut] = useState(false);

  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setShowCartShortcut(!entry.isIntersecting), {
      rootMargin: "-80px 0px 0px",
    });
    observer.observe(document.getElementById("gear-cart"));
    return () => observer.disconnect();
  }, []);

  const openPanel = useCallback((product = null) => {
    if (!document.activeElement?.closest(".gear-dialog")) opener.current = document.activeElement;
    setCartOpen(!product);
    setQuickViewId(product?.id ?? null);
  }, []);

  const closePanel = () => {
    setCartOpen(false);
    setLineLimitReached(false);
    setQuickViewId(null);
    requestAnimationFrame(() => {
      const trigger = opener.current;
      if (trigger?.isConnected && trigger !== document.body) trigger.focus({ preventScroll: true });
      else document.getElementById("gear-cart")?.focus({ preventScroll: true });
    });
  };
  const checkoutReturn = searchParams.get("checkout");
  const returnedCheckoutSessionId = searchParams.get("session_id") || "";
  const checkoutSessionId = returnedCheckoutSessionId || pendingCheckoutSessionId;
  const shouldVerifyCheckout = STRIPE_CHECKOUT_SESSION_ID_PATTERN.test(checkoutSessionId)
    && ((Boolean(pendingCheckoutSessionId) && checkoutReturn !== "cancelled")
      || ["success", "processing"].includes(checkoutReturn));

  const {
    data: checkoutResult,
    isFetching: isCheckingCheckout,
    isError: checkoutCheckFailed,
  } = useQuery({
    queryKey: ["checkoutStatus", checkoutSessionId],
    queryFn: async () => {
      const response = await base44.functions.invoke("checkoutStatus", { sessionId: checkoutSessionId });
      return response?.data;
    },
    enabled: appParams.hasBase44Config && shouldVerifyCheckout,
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * (2 ** attempt), 5000),
    refetchInterval: (query) => ["open", "processing"].includes(query.state.data?.status) ? 2500 : false,
    refetchOnWindowFocus: true,
  });

  const {
    data: products = [],
    isLoading,
    isPending: productsPending,
    isFetching: productsFetching,
    isPaused: productsPaused,
    isError: productsFailed,
    refetch: retryProducts,
  } = useQuery({
    queryKey: ["products"],
    queryFn: () => base44.entities.Product.list("sort_order", 50),
    enabled: appParams.hasBase44Config,
    staleTime: 60000, // Cache products list for 1 minute
    gcTime: 300000,   // Keep in cache garbage collection for 5 minutes
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const { data: settingsRecords = [] } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });
  const videoSources = settingsRecords[0]?.background_video_urls?.length
    ? settingsRecords[0].background_video_urls
    : DEFAULT_BACKGROUND_VIDEO_SOURCES;

  const visibleProducts = useMemo(() => {
    return products.filter((product) => product.is_active !== false);
  }, [products]);

  // React Query can pause offline before a single response. Then isLoading
  // and isError are both false and the [] fallback is not a real catalogue.
  // Wait through a background refresh too, so a stale cached list cannot
  // discard saved items or consume a product link before its product arrives.
  const catalogueReady = appParams.hasBase44Config && !productsPending && !productsFetching && !productsPaused && !productsFailed;
  const quickViewProduct = visibleProducts.find(product => product.id === quickViewId);
  // Cart links and the home merch rail are one-shot entry points. Preserve
  // unrelated search params, particularly the Stripe return identifiers.
  useEffect(() => {
    const productId = searchParams.get("product");
    const cartRequested = searchParams.get("cart") === "open";
    if (!cartRequested && (!productId || !catalogueReady)) return;
    const product = visibleProducts.find(item => String(item.id) === productId);
    if (cartRequested) openPanel();
    else if (product) openPanel(product);
    const next = new URLSearchParams(searchParams);
    next.delete("product");
    next.delete("cart");
    setSearchParams(next, { replace: true });
  }, [catalogueReady, openPanel, searchParams, setSearchParams, visibleProducts]);

  useEffect(() => {
    if (!catalogueReady || cart.length === 0) return;

    const productsById = new Map(visibleProducts.map((product) => [product.id, product]));
    // "Removed" and "refreshed" are different events and must not share a flag:
    // a silent price/stock refresh is routine, but the warning it used to
    // trigger — "items were removed" — is not. Every returning visitor with a
    // saved cart saw that false alarm on page load.
    let removed = false;
    let refreshed = false;
    const nextCart = cart.flatMap((item) => {
      const product = productsById.get(item.id);
      if (!product) {
        removed = true;
        return [];
      }
      const stock = Number(product.stock_quantity);
      if (product.coming_soon === true || (Number.isFinite(stock) && stock <= 0)) {
        removed = true;
        return [];
      }

      const maxQuantity = getMaximumQuantity(product, item.size);
      if (maxQuantity <= 0) {
        removed = true;
        return [];
      }
      const quantity = Math.max(1, Math.min(Math.floor(Number(item.quantity) || 1), maxQuantity));
      const updated = {
        ...item,
        name: product.name,
        price_aud: product.price_aud,
        image_url: product.image_url,
        stock_quantity: product.stock_quantity,
        shipping_required: product.shipping_required !== false,
        flat_shipping_aud: product.flat_shipping_aud ?? null,
        max_quantity: maxQuantity,
        quantity,
      };

      if (
        quantity !== item.quantity
        || maxQuantity !== item.max_quantity
        || updated.name !== item.name
        || updated.price_aud !== item.price_aud
        || updated.stock_quantity !== item.stock_quantity
        || updated.shipping_required !== item.shipping_required
        || updated.flat_shipping_aud !== item.flat_shipping_aud
      ) {
        refreshed = true;
      }
      return [updated];
    });

    if (removed || refreshed) {
      setCart(nextCart);
    }
    if (removed) {
      setCheckoutError("");
      setCheckoutNotice("Some unavailable cart items were removed. Please review your cart before checkout.");
    }
  }, [catalogueReady, visibleProducts, cart]);

  // Extract categories dynamically
  const categories = useMemo(() => {
    const list = new Set();
    visibleProducts.forEach(p => {
      if (p.category) list.add(p.category);
    });
    return ["All", ...Array.from(list)];
  }, [visibleProducts]);

  const filteredProducts = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/);
    const matches = visibleProducts.filter(product => {
      if (selectedCategory !== "All" && selectedCategory !== product.category) return false;
      if (inStockOnly && !isAvailable(product)) return false;
      const details = [product.name, product.category, product.description, product.details].join(" ").toLowerCase();
      return words.every(word => details.includes(word));
    });
    if (sortBy === "asc") return matches.sort((a, b) => Number(a.price_aud) - Number(b.price_aud));
    if (sortBy === "desc") return matches.sort((a, b) => Number(b.price_aud) - Number(a.price_aud));
    return matches;
  }, [visibleProducts, selectedCategory, query, inStockOnly, sortBy]);

  const filtered = Boolean(query.trim() || inStockOnly || selectedCategory !== "All");
  const resetFilters = () => {
    setQuery("");
    setSelectedCategory("All");
    setInStockOnly(false);
    setSortBy("featured");
  };

  useEffect(() => {
    try { localStorage.setItem("rlt_cart", JSON.stringify(cart)); } catch { /* private mode / quota — cart stays in memory */ }
    window.dispatchEvent(new CustomEvent("rlt_cart_changed", { detail: { count: cart.reduce((s, i) => s + i.quantity, 0) } }));
  }, [cart]);

  useEffect(() => {
    if (!cartOpen || !window.visualViewport) {
      setCartViewport(null);
      return undefined;
    }
    const viewport = window.visualViewport;
    const syncViewport = () => {
      setCartViewport({
        height: Math.max(320, Math.round(viewport.height)),
        top: Math.max(0, Math.round(viewport.offsetTop)),
      });
    };
    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    return () => {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
    };
  }, [cartOpen]);

  useEffect(() => {
    const openCart = () => openPanel();
    window.addEventListener("rlt_open_cart", openCart);
    return () => window.removeEventListener("rlt_open_cart", openCart);
  }, [openPanel]);

  // Prefill checkout details for signed-in buyers (they can still edit them).
  useEffect(() => {
    if (user?.email) {
      setCheckoutName((current) => current || trustedCheckoutName(user));
      setCheckoutEmail((current) => current || user.email || "");
    }
  }, [user]);

  const addToCart = useCallback((product, size, amount = 1) => {
    if (product.coming_soon === true) return;

    const maxQuantity = getMaximumQuantity(product, size);
    if (maxQuantity <= 0) return;

    // The add buttons provide their own impact.
    const cartItemId = product.id + (size ? "-" + size : "");

    if (cart.length >= MAX_CART_LINES && !cart.some(item => item.cartItemId === cartItemId)) {
      setLineLimitReached(true);
      openPanel();
      return;
    }
    setCart((curr) => {
      const existing = curr.find((item) => item.cartItemId === cartItemId);
      if (existing) {
        return curr.map((item) =>
          item.cartItemId === cartItemId ? { ...item, quantity: Math.min(item.quantity + amount, maxQuantity) } : item
        );
      }
      if (curr.length >= MAX_CART_LINES) return curr;
      return [...curr, {
        cartItemId,
        id: product.id,
        name: product.name,
        price_aud: product.price_aud,
        image_url: product.image_url,
        stock_quantity: product.stock_quantity,
        shipping_required: product.shipping_required !== false,
        flat_shipping_aud: product.flat_shipping_aud ?? null,
        max_quantity: maxQuantity,
        quantity: Math.min(amount, maxQuantity),
        size,
      }];
    });
    openPanel();
  }, [cart, openPanel]);

  const subscribeToRelease = useCallback(async (product, email) => {
    if (!product?.id || !email) return false;
    const response = await base44.functions.invoke("subscribeProductRelease", {
      productId: product.id,
      email,
      name: user?.full_name || "",
    });
    toast({
      title: response?.data?.alreadyLive ? "Already live" : "Release alert saved",
      description: response?.data?.alreadyLive ? "This product is already available in the store." : "We'll let you know when it drops.",
    });
    return true;
  }, [user?.full_name]);

  const updateQuantity = useCallback((cartItemId, change) => {
    selectionChanged();
    const normalizedCartItemId = String(cartItemId || "");
    setCart((curr) => 
      curr.flatMap((item) => {
        if (String(item.cartItemId || "") === normalizedCartItemId) {
          if (change < 0 && item.quantity <= 1) return [];
          const maxQuantity = Math.max(1, Math.min(20, Math.floor(Number(item.max_quantity) || 1)));
          const newQty = Math.max(1, Math.min(item.quantity + change, maxQuantity));
          return [{ ...item, quantity: newQty }];
        }
        return [item];
      })
    );
  }, []);

  const removeFromCart = useCallback((cartItemId) => {
    lightImpact();
    const normalizedCartItemId = String(cartItemId || "");
    setCart((curr) => curr.filter((item) => String(item.cartItemId || "") !== normalizedCartItemId));
    setCheckoutError("");
    setCheckoutNotice("");
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + (Number(item.price_aud || 0) * item.quantity), 0);

  // The free-shipping threshold is saved alongside the other store settings so
  // this progress bar and createCheckout make the same decision.
  const storeSettings = settingsRecords[0] || {};
  const shippingThreshold = freeShippingThresholdAud(storeSettings);
  const progressPercent = shippingThreshold > 0 ? Math.min(100, (cartSubtotal / shippingThreshold) * 100) : 100;
  const needsMore = Math.max(0, shippingThreshold - cartSubtotal);
  const isFreeShipping = cartSubtotal >= shippingThreshold;

  // ── Fulfilment: PAC-priced AusPost shipping or Vegas collection ────────
  // AusPost is domestic-only, so "outside Australia" is not a preference — it
  // decides the whole flow. Collection is therefore always available to an
  // overseas buyer; the admin toggle only controls whether AUSTRALIAN customers
  // may also choose to collect instead of paying postage.
  const pickupForEveryone = storeSettings.pickup_enabled === true
    && (storeSettings.pickup_audience || "international") === "everyone";
  const pickupLabel = storeSettings.pickup_label || "Collect in Las Vegas at the event";
  const pickupInstructions = storeSettings.pickup_instructions || "";
  const [orderCountry, setOrderCountry] = useState("AU");
  const isAuOrder = orderCountry === "AU";
  const pickupAvailable = !isAuOrder || pickupForEveryone;
  const shippingAvailable = isAuOrder;
  // Fixed (flat-rate) mode vs live AusPost quotes. In fixed mode postage is
  // deterministic, so the storefront skips the postcode calculator and shows
  // the flat rate; createCheckout still computes the authoritative amount.
  const isFixedShipping = shippingModeSettings(storeSettings).mode === "fixed";
  const [deliveryMode, setDeliveryMode] = useState("shipping");
  // Keep the choice legal whenever the country or the admin settings change.
  useEffect(() => {
    if (!shippingAvailable && pickupAvailable) setDeliveryMode("pickup");
    else if (!pickupAvailable && shippingAvailable) setDeliveryMode("shipping");
  }, [shippingAvailable, pickupAvailable]);
  // A cart of only non-physical items (membership, anything digital) has no
  // parcel: no postage to quote, no collection point, and no reason to block an
  // overseas buyer. createCheckout re-derives this from the saved products.
  const cartNeedsShipping = cart.length > 0 && cart.some((item) =>
    item.shipping_required !== false || (isFixedShipping && Number(item.flat_shipping_aud) > 0)
  );
  // Flat postage for the current cart (fixed mode), before the free waiver —
  // orderTotals applies the waiver. Mirrors the server calculation.
  const flatShippingCents = computeFlatShippingCents(cart, storeSettings);
  const isPickup = !cartNeedsShipping ? false : deliveryMode === "pickup" && pickupAvailable;
  const hasNoDeliveryCharge = !cartNeedsShipping || isPickup;
  // Nothing can be ordered when we can neither ship nor let them collect.
  const cannotFulfil = cartNeedsShipping && !shippingAvailable && !pickupAvailable;

  const [shippingPostcode, setShippingPostcode] = useState("");
  const [shippingRates, setShippingRates] = useState([]);
  const [shippingRatesFor, setShippingRatesFor] = useState("");
  const [selectedShippingCode, setSelectedShippingCode] = useState("");
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState("");

  const cartSignature = useMemo(
    () => cart.map((item) => `${item.id}:${item.quantity}`).sort().join("|"),
    [cart]
  );
  const ratesStale = !shippingRates.length || shippingRatesFor !== `${shippingPostcode.trim()}::${cartSignature}`;
  const selectedRate = shippingRates.find((rate) => rate.code === selectedShippingCode);

  // The summary uses the selected signed PAC quote. createCheckout independently
  // verifies that quote, then applies the saved free-shipping threshold.
  const checkoutTotals = orderTotals({
    subtotalCents: toCents(cartSubtotal),
    shippingCents: hasNoDeliveryCharge
      ? 0
      : isFixedShipping
        ? flatShippingCents
        : (selectedRate && !ratesStale ? toCents(selectedRate.price_aud) : 0),
    settings: storeSettings,
    isPickup: hasNoDeliveryCharge,
  });
  const roundedCartSubtotal = Number(cartSubtotal.toFixed(2));
  const appliedPromoIsCurrent = appliedPromo?.subtotalAud === roundedCartSubtotal;
  const promoDiscountCents = appliedPromoIsCurrent ? toCents(appliedPromo.discountAud) : 0;
  const checkoutTotalCents = Math.max(0, checkoutTotals.totalCents - promoDiscountCents);

  useEffect(() => {
    if (appliedPromo && !appliedPromoIsCurrent) setAppliedPromo(null);
  }, [appliedPromo, appliedPromoIsCurrent]);

  const calculateShipping = async () => {
    const trimmed = shippingPostcode.trim();
    if (!/^\d{4}$/.test(trimmed)) {
      setShippingError("Enter a valid 4-digit Australian postcode.");
      return;
    }
    setShippingLoading(true);
    setShippingError("");
    setCheckoutError("");
    try {
      const response = await base44.functions.invoke("auspostRates", {
        toPostcode: trimmed,
        cart: cart.map((item) => ({ productId: item.id, quantity: item.quantity })),
      });
      const services = Array.isArray(response?.data?.services) ? response.data.services : [];
      if (!services.length) throw new Error("No AusPost shipping options are available for this postcode.");
      setShippingRates(services);
      setShippingRatesFor(`${trimmed}::${cartSignature}`);
      setSelectedShippingCode(services[0].code);
    } catch (error) {
      const message = error?.response?.data?.error
        || error?.data?.error
        || error?.message
        || "Could not calculate shipping right now.";
      setShippingError(message);
      setShippingRates([]);
      setShippingRatesFor("");
      setSelectedShippingCode("");
    } finally {
      setShippingLoading(false);
    }
  };

  const applyPromoCode = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setApplyingPromo(true);
    setCheckoutError("");
    setCheckoutNotice("");
    try {
      const response = await base44.functions.invoke("promoCodes", {
        action: "validate",
        code,
        subtotalAud: roundedCartSubtotal,
      });
      if (!response?.data?.valid) {
        setAppliedPromo(null);
        setCheckoutError(response?.data?.error || "That promo code is not valid.");
        return;
      }
      setPromoInput(response.data.code);
      setAppliedPromo({
        code: response.data.code,
        description: response.data.description,
        discountAud: Number(response.data.discountAud || 0),
        subtotalAud: roundedCartSubtotal,
      });
      setCheckoutNotice(`${response.data.code} applied — ${response.data.description}. Stripe will verify it again at checkout.`);
    } catch (error) {
      setAppliedPromo(null);
      setCheckoutError(error?.response?.data?.error || error?.data?.error || "We couldn't check that promo code. Please try again.");
    } finally {
      setApplyingPromo(false);
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    const customerName = checkoutName.trim();
    const customerEmail = checkoutEmail.trim().toLowerCase();
    if (cart.length === 0 || overLineLimit || !customerName || !customerEmail) return;

    if (cannotFulfil) {
      setCheckoutError("We currently only ship within Australia.");
      return;
    }
    if (!isFixedShipping && cartNeedsShipping && !isPickup && (ratesStale || !selectedRate)) {
      setShippingError("Please calculate and select an AusPost shipping option before checkout.");
      return;
    }

    if (window.self !== window.top) {
      // Info-style notice (not an error): the preview iframe blocks the Stripe redirect.
      setCheckoutError("");
      setCheckoutNotice("Checkout works from the published app, not inside the preview window. Open the live site to complete your order.");
      return;
    }

    setCheckingOut(true);
    setCheckoutError("");
    setCheckoutNotice("");
    try {
      const checkoutRequestId = getOrCreateCheckoutRequestId();
      const response = await base44.functions.invoke("createCheckout", {
        items: cart.map((item) => ({ productId: item.id, quantity: item.quantity, size: item.size || "" })),
        customerName,
        customerEmail,
        fulfilment: isPickup ? "pickup" : "shipping",
        country: orderCountry,
        // Fixed mode carries no client quote — the server derives the flat rate.
        shipping: !cartNeedsShipping || isPickup || isFixedShipping
          ? null
          : {
              code: selectedRate.code,
              name: selectedRate.name,
              postcode: shippingPostcode.trim(),
              price_aud: selectedRate.price_aud,
              signature: selectedRate.signature,
              expires_at: selectedRate.expires_at,
            },
        promoCode: appliedPromoIsCurrent ? appliedPromo.code : "",
        checkoutRequestId,
      });

      if (response?.data?.url) {
        const checkoutUrl = new URL(response.data.url);
        if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.stripe.com") {
          throw new Error("The secure checkout link could not be verified.");
        }
        const returnedSessionId = String(response?.data?.sessionId || "");
        if (!STRIPE_CHECKOUT_SESSION_ID_PATTERN.test(returnedSessionId)) {
          throw new Error("The secure checkout session could not be verified.");
        }
        setPendingCheckoutSessionId(returnedSessionId);
        try { localStorage.setItem(PENDING_CHECKOUT_SESSION_KEY, returnedSessionId); } catch { /* private mode / quota */ }
        // Native shell: hand off to the system browser sheet so the WebView
        // stays on the local app; web keeps the full-page Stripe redirect.
        if (isNativeApp()) {
          setSearchParams({ checkout: "processing", session_id: returnedSessionId });
        }
        mediumImpact();
        await openExternalUrl(response.data.url, { fallback: "navigate" });
      } else {
        throw new Error("Failed to create checkout session.");
      }
    } catch (err) {
      const errorData = err?.response?.data || err?.data || {};
      if (errorData.unavailableProductIds?.length) {
        setCart((curr) => curr.filter((item) => !errorData.unavailableProductIds.includes(item.id)));
        setCheckoutNotice("Some unavailable cart items were removed. Please review your cart before checkout.");
      }
      if (errorData.promoCodeInvalid) setAppliedPromo(null);
      if (errorData.checkoutRequestInvalid) clearCheckoutRequestId();
      setCheckoutError(errorData.error || err?.message || "An error occurred during checkout.");
    } finally {
      setCheckingOut(false);
    }
  };

  const isVerifiedPaid = checkoutResult?.status === "paid";
  const isCheckoutProcessing = shouldVerifyCheckout && !isVerifiedPaid
    && !checkoutCheckFailed
    && (isCheckingCheckout || !checkoutResult || ["open", "processing"].includes(checkoutResult?.status));
  const isCheckoutExpired = checkoutResult?.status === "expired";
  const isCancelled = checkoutReturn === "cancelled";

  useEffect(() => {
    if (!isVerifiedPaid) return;
    try {
      localStorage.removeItem("rlt_cart");
      localStorage.removeItem(PENDING_CHECKOUT_SESSION_KEY);
      clearCheckoutRequestId();
    } catch { /* private mode / quota */ }
    setPendingCheckoutSessionId("");
    setCart([]);
  }, [isVerifiedPaid]);

  useEffect(() => {
    if (!isCheckoutExpired) return;
    try { localStorage.removeItem(PENDING_CHECKOUT_SESSION_KEY); } catch { /* private mode / quota */ }
    clearCheckoutRequestId();
    setPendingCheckoutSessionId("");
  }, [isCheckoutExpired]);

  const clearAlerts = () => {
    setSearchParams({});
  };

  const awaitingRate = !isFixedShipping && cartNeedsShipping && !isPickup && (ratesStale || !selectedRate);
  const goToCartSection = (id) => {
    selectionChanged();
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  return (
    <main className="gear-shop relative min-h-dvh bg-background px-4 pb-[calc(5rem+var(--safe-bottom))] pt-[calc(6.5rem+env(safe-area-inset-top,0px))] text-foreground md:px-8 overflow-hidden">
      <BackgroundVideo sources={videoSources} />
      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="gear-masthead">
          <div className="min-w-0">
            <p className="gear-type flex items-center gap-2"><Sparkles size={15} /> Las Vegas · Official gear</p>
            <h1>Takeover <span>Store</span></h1>
          </div>
          <button id="gear-cart" type="button" onClick={() => { lightImpact(); openPanel(); }}>
            <ShoppingCart size={20} />
            <span>Cart <strong key={cartCount}>{cartCount}</strong></span>
            {cartCount > 0 && <span className="gear-subtotal">${cartSubtotal.toFixed(2)}</span>}
          </button>
        </div>
        <nav className="gear-links" aria-label="Shopping help">
          <Link to="/shipping"><Truck size={16} />
            {settingsRecords.length
              ? shippingThreshold > 0
                ? `Free AU shipping from $${shippingThreshold.toLocaleString("en-AU", { maximumFractionDigits: 2 })}`
                : "Free AU shipping"
              : "Shipping"}
          </Link>
          <a href="#sizing" onClick={() => selectionChanged()}><Ruler size={16} /> Size guide</a>
          <Link to="/account?tab=orders"><ShoppingBag size={16} /> My orders</Link>
          <Link to="/refunds"><RotateCcw size={16} /> Returns &amp; refunds</Link>
        </nav>

        {/* Success/Cancel Banners */}
        <AnimatePresence>
          {isVerifiedPaid && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-6 border border-emerald-500/30 bg-emerald-500/10 p-6 cmd-glass shadow-lg text-emerald-400 space-y-4"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-xl uppercase tracking-wider text-foreground">Payment confirmed</h3>
                  <p className="text-sm text-slate-200 mt-1">
                    Order #{checkoutResult?.orderNumber || "confirmed"} is paid. Your receipt and fulfilment updates are available from your account.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 pt-2">
                <Link to="/account?tab=orders" className="flex items-center justify-between border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 min-h-[44px] text-xs font-bold uppercase tracking-wider text-emerald-400 hover:bg-emerald-500 hover:text-white transition-colors">
                  <span>Track in My Orders</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
                <Link to="/forum" className="flex items-center justify-between border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 min-h-[44px] text-xs font-bold uppercase tracking-wider text-emerald-400 hover:bg-emerald-500 hover:text-white transition-colors">
                  <span>Join the Forum</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
                <button onClick={clearAlerts} className="flex items-center justify-between border border-border bg-card/25 px-4 py-3 min-h-[44px] text-xs font-bold uppercase tracking-wider text-foreground hover:bg-card transition-colors cursor-pointer">
                  <span>Continue Shopping</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}

          {isCheckoutProcessing && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-6 flex items-start gap-3 border border-sky-500/30 bg-sky-500/10 p-4 text-sky-200 cmd-glass shadow-lg"
              role="status"
            >
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Checking your Stripe payment…</p>
                <p className="mt-1 text-xs text-slate-300">Keep this page open. Your cart will only clear after Stripe confirms payment.</p>
              </div>
            </motion.div>
          )}

          {(checkoutCheckFailed || isCheckoutExpired || (checkoutReturn === "success" && !shouldVerifyCheckout)) && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-6 flex items-start justify-between gap-3 border border-amber-500/35 bg-amber-500/10 p-4 text-amber-300 cmd-glass shadow-lg"
              role="alert"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">{isCheckoutExpired ? "Checkout expired" : "Payment is not confirmed yet"}</p>
                  <p className="mt-1 text-xs text-slate-300">Your cart has been kept. Check your Stripe receipt or try checkout again.</p>
                </div>
              </div>
              <button onClick={clearAlerts} className="min-h-[44px] p-3 text-xs font-bold uppercase tracking-wider underline">Dismiss</button>
            </motion.div>
          )}

          {isCancelled && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-6 flex items-center justify-between border border-primary/30 bg-primary/10 p-4 text-primary cmd-glass shadow-lg"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5" />
                <p className="text-sm font-semibold">Checkout cancelled. Your items are safe in your cart.</p>
              </div>
              <button onClick={clearAlerts} className="min-h-[44px] min-w-[44px] p-3 text-xs uppercase tracking-wider font-bold hover:text-white transition-colors underline cursor-pointer">Dismiss</button>
            </motion.div>
          )}
        </AnimatePresence>

        {visibleProducts.length > 0 && (
          <section aria-label="Filter merchandise" className="gear-tools">
            <div className="gear-search">
              <Search size={17} aria-hidden="true" />
              <Input
                type="search"
                aria-label="Search merchandise"
                placeholder="Search gear"
                value={query}
                onChange={event => setQuery(event.target.value)}
                className="min-w-0 h-11 pl-10"
              />
            </div>
            <select
              className="min-h-11 min-w-0 truncate rounded-lg border border-input bg-background px-3 text-sm font-semibold"
              aria-label="Sort merchandise"
              value={sortBy}
              onChange={event => { selectionChanged(); setSortBy(event.target.value); }}
            >
              <option value="featured">Featured</option>
              <option value="asc">Price ↑</option>
              <option value="desc">Price ↓</option>
            </select>
            <label className="gear-stock">
              <input type="checkbox" checked={inStockOnly} onChange={event => { selectionChanged(); setInStockOnly(event.target.checked); }} />
              In stock only
            </label>
            <div className="gear-result">
              {filtered || sortBy !== "featured" ? (
                <button type="button" onClick={() => { selectionChanged(); resetFilters(); }}>Reset</button>
              ) : null}
              <span role="status">{filteredProducts.length} {filteredProducts.length === 1 ? "item" : "items"}</span>
            </div>
            <div role="group" aria-label="Catalogue layout" className="gear-layout">
              <button type="button" aria-label="Grid view" aria-pressed={!compact} onClick={() => changeView(false)}><LayoutGrid size={17} /></button>
              <button type="button" aria-label="List view" aria-pressed={compact} onClick={() => changeView(true)}><List size={18} /></button>
            </div>
            {categories.length > 1 && (categories.length > 2 || visibleProducts.some(product => !product.category)) && (
              <div role="group" aria-label="Categories" className="store-category-rail gear-categories">
                {categories.map(category => (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={category === selectedCategory}
                    onClick={() => { if (category !== selectedCategory) selectionChanged(); setSelectedCategory(category); }}
                  >
                    {category}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="mt-5">
          {isLoading ? (
            <SkeletonLoader />
          ) : filteredProducts.length === 0 ? (
            <div className="gear-empty">
              <BagIcon className="mx-auto mb-4 h-10 w-10 text-accent stroke-1" />
              {!catalogueReady && !visibleProducts.length ? (
                <>
                  <h2>Store unavailable</h2>
                  <p>{productsPaused ? "The store will refresh when you reconnect." : "We couldn’t load the merchandise."} Your saved cart is still here.</p>
                  <Button onClick={() => retryProducts()}>Try again</Button>
                </>
              ) : filtered ? (
                <>
                  <h2>No matching gear</h2>
                  <p>Try a different search or browse the full collection.</p>
                  <Button onClick={resetFilters}>Clear filters</Button>
                </>
              ) : (
                <>
                  <h2>More gear coming soon</h2>
                  <p>Check back for the next Rugby League Takeover release.</p>
                  <Button asChild variant="outline"><Link to="/"><ArrowLeft size={16} /> Back to home</Link></Button>
                </>
              )}
            </div>
          ) : (
            <div
              className="gear-grid"
              data-layout={compact ? "list" : "grid"}
              data-editorial={!filtered && sortBy === "featured" && !compact}
            >
              {filteredProducts.map(product => (
                <ProductCard
                  key={product.id}
                  product={product}
                  addToCart={addToCart}
                  cart={cart}
                  showStockNumbers={storeSettings.store_show_stock_numbers === true}
                  onOpenQuickView={openPanel}
                />
              ))}
            </div>
          )}
          {/* Sponsored */}
          <div className="py-8">
            <AdSlot position="banner-bottom" size="banner" className="w-full" />
          </div>
          <StoreSizeGuide />
          <StoreFaq />
        </div>
      </div>

      <Dialog.Root open={Boolean(cartOpen || quickViewProduct)} onOpenChange={open => { if (!open) closePanel(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="gear-shade" />
          {quickViewProduct && (
            <ProductQuickViewModal
              key={quickViewProduct.id}
              product={quickViewProduct}
              cart={cart}
              user={user}
              onSubscribeRelease={subscribeToRelease}
              onClose={closePanel}
              addToCart={addToCart}
              showStockNumbers={storeSettings.store_show_stock_numbers === true}
            />
          )}
          {cartOpen && (
            <Dialog.Content
              className="gear-dialog gear-drawer"
              aria-describedby={undefined}
              onCloseAutoFocus={event => event.preventDefault()}
              style={cartViewport
                ? { top: `${cartViewport.top}px`, height: `${cartViewport.height}px` }
                : undefined}
            >
              <div className="gear-head">
                <Dialog.Title className="flex items-center gap-2 font-display text-2xl uppercase">
                  <ShoppingBag className="h-5 w-5 text-accent" /> Your cart ({cartCount})
                </Dialog.Title>
                <button type="button" onClick={closePanel} className="gear-close" aria-label="Close cart">
                  <X size={18} />
                </button>
              </div>
              {cart.length > 0 && (
                <nav className="gear-jumps" aria-label="Jump to checkout section">
                  <button onClick={() => goToCartSection("gear-items")}>Items</button>
                  {cartNeedsShipping && <button className="gear-delivery-tab" onClick={() => goToCartSection("gear-delivery")}>Delivery</button>}
                  <button onClick={() => goToCartSection("gear-summary")}>Summary</button>
                  <button onClick={() => goToCartSection("gear-details")}>Details</button>
                </nav>
              )}
              <div data-cart-scroll className="gear-scroll cmd-scrollbar">
                {(overLineLimit || (lineLimitReached && cart.length >= MAX_CART_LINES)) && (
                  <p role="status" className="mb-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                    {overLineLimit
                      ? `You have ${cart.length} different products or sizes. Reduce this to ${MAX_CART_LINES} before checkout.`
                      : `Item not added. Remove a product or size to make room. Each order can include up to ${MAX_CART_LINES} different products or sizes.`}
                  </p>
                )}
                {checkoutNotice && !cart.length && <p role="status" className="text-sm text-amber-200">{checkoutNotice}</p>}
                {cart.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center text-center px-4">
                    <ShoppingBag className="h-14 w-14 stroke-1 mb-4 text-accent" />
                    <h4 className="text-lg font-display uppercase tracking-wider text-foreground">Your cart is empty</h4>
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-xs">Browse our merch collection and add items to get started</p>
                    <Button
                      onClick={closePanel}
                      variant="outline"
                      className="mt-6 rounded-none border-primary text-primary hover:bg-primary hover:text-primary-foreground font-bold uppercase tracking-widest text-xs px-6 py-3 cursor-pointer"
                    >
                      Continue Shopping
                    </Button>
                  </div>
                ) : (
                  <div id="gear-items" tabIndex={-1} className="grid min-w-0 gap-3">
                    {cart.map((item) => (
                      <motion.div
                        key={item.cartItemId}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        className="gear-line relative group/item"
                      >
                        <div className="aspect-square w-full overflow-hidden rounded-lg bg-muted/10">
                          {item.image_url && (
                            <img src={item.image_url} alt={item.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover/item:scale-105" />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <h4 className="text-sm font-bold text-foreground">{item.name}</h4>
                            {item.size && (
                              <span className="inline-block bg-primary/10 border border-primary/20 text-[9px] font-bold text-primary px-1.5 py-0.5 uppercase tracking-wider mt-1">
                                Size: {item.size}
                              </span>
                            )}
                            <p className="mt-1 text-sm font-semibold tabular-nums text-accent">
                              ${(Number(item.price_aud || 0) * item.quantity).toFixed(2)} AUD
                              {item.quantity > 1 && <span className="ml-2 text-xs text-muted-foreground">${Number(item.price_aud || 0).toFixed(2)} each</span>}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <div className="flex items-center overflow-hidden rounded-lg border border-border">
                              <button
                                onClick={() => updateQuantity(item.cartItemId, -1)}
                                aria-label={`Decrease quantity of ${item.name}`}
                                disabled={item.quantity <= 1}
                                className="flex h-11 w-11 items-center justify-center bg-card text-slate-300 transition-colors hover:bg-muted hover:text-white cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-10 text-center text-xs font-mono font-bold text-foreground">{item.quantity}</span>
                              <button
                                onClick={() => updateQuantity(item.cartItemId, 1)}
                                aria-label={`Increase quantity of ${item.name}`}
                                disabled={item.quantity >= item.max_quantity}
                                className="flex h-11 w-11 items-center justify-center bg-card text-slate-300 transition-colors hover:bg-muted hover:text-white cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <button 
                              onClick={() => removeFromCart(item.cartItemId)}
                              className="touch-target flex items-center justify-center text-slate-400 transition-colors hover:text-destructive cursor-pointer"
                              aria-label={`Remove ${item.name} from cart`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}

                    {/* Adding an item auto-opens this drawer, which covers the
                        shop — without an obvious way back, shoppers assumed only
                        one product could be bought per order. This returns them
                        to browsing with the cart intact. */}
                    <button
                      type="button"
                      onClick={closePanel}
                      className="flex min-h-11 w-full items-center justify-center gap-2 border border-primary/40 bg-primary/[0.06] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.2em] text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to shop · add more items
                    </button>
                  </div>
                )}

              {cart.length > 0 && (
                <div className="mt-4 border-t border-border/60 pt-4 pb-safe">
                  {cartNeedsShipping && <h3 id="gear-delivery" tabIndex={-1} className="gear-heading">Delivery</h3>}
                  {!hasNoDeliveryCharge && (
                    <div className="mb-4 bg-muted/20 border border-border/40 p-3 space-y-2">
                      <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
                        <span className="flex items-center gap-1">{needsMore > 0 ? `Spend $${needsMore.toFixed(2)} AUD more for free shipping` : <><Rocket className="h-3 w-3 inline" /> You qualify for free shipping!</>}</span>
                      </div>
                      <div className="h-1.5 w-full bg-border overflow-hidden rounded-full">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPercent}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full bg-gradient-to-r from-primary to-accent"
                        />
                      </div>
                    </div>
                  )}

                  {/* AusPost ships domestically; optional Vegas collection is
                      controlled in Site Settings for the configured audience. */}
                  {cartNeedsShipping && (
                    <div className="mb-4 border border-border/40 bg-background/35 p-3 space-y-3">
                      <label htmlFor="order-country" className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                        <MapPin className="h-3 w-3 text-primary" /> Where are you ordering from?
                      </label>
                      <select
                        id="order-country"
                        value={orderCountry}
                        onChange={(e) => setOrderCountry(e.target.value)}
                        className="h-11 w-full rounded-none border border-border/40 bg-background px-3 text-sm"
                      >
                        <option value="AU">Australia</option>
                        <option value="INTL">Outside Australia</option>
                      </select>

                      {(shippingAvailable || pickupAvailable) && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {shippingAvailable && (
                            <button
                              type="button"
                              onClick={() => { if (isPickup) selectionChanged(); setDeliveryMode("shipping"); }}
                              aria-pressed={!isPickup}
                              className={`flex min-h-11 items-center gap-2 border px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider transition-all ${
                                !isPickup ? "border-primary/50 bg-primary/10 text-foreground" : "border-border/40 text-muted-foreground hover:border-border"
                              }`}
                            >
                              <Truck className="h-3.5 w-3.5 shrink-0" /> Ship it to me
                            </button>
                          )}
                          {pickupAvailable && (
                            <button
                              type="button"
                              onClick={() => { if (!isPickup) selectionChanged(); setDeliveryMode("pickup"); }}
                              aria-pressed={isPickup}
                              className={`flex min-h-11 items-center gap-2 border px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider transition-all ${
                                isPickup ? "border-primary/50 bg-primary/10 text-foreground" : "border-border/40 text-muted-foreground hover:border-border"
                              }`}
                            >
                              <MapPin className="h-3.5 w-3.5 shrink-0" /> {pickupLabel}
                            </button>
                          )}
                        </div>
                      )}

                      {isPickup && (
                        <div className="border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">{pickupLabel} · No shipping cost</p>
                          {pickupInstructions && (
                            <p className="mt-1.5 whitespace-pre-line text-[11px] leading-relaxed text-slate-300">{pickupInstructions}</p>
                          )}
                        </div>
                      )}

                      {cannotFulfil && (
                        <p className="text-[11px] leading-relaxed text-amber-400">
                          We currently only ship within Australia, and collection isn&apos;t available right now.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Fixed (flat-rate) shipping — no postcode calculator; the
                      rate is deterministic and re-verified server-side. */}
                  {isFixedShipping && cartNeedsShipping && !isPickup && (
                  <div className="mb-4 border border-border/40 bg-background/35 p-3">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                        <Truck className="h-3 w-3 text-primary" /> Shipping (flat rate · domestic AU)
                      </p>
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        {isFreeShipping ? "FREE" : `$${fromCents(flatShippingCents).toFixed(2)} AUD`}
                      </span>
                    </div>
                    <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                      {isFreeShipping
                        ? "Your order qualifies for free shipping."
                        : "Flat-rate Australia-wide postage. Your full delivery address is collected securely in Stripe Checkout."}
                    </p>
                  </div>
                  )}

                  {!isFixedShipping && cartNeedsShipping && !isPickup && (
                  <div className="mb-4 border border-border/40 bg-background/35 p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                        <Truck className="h-3 w-3 text-primary" /> Shipping (AusPost PAC · domestic AU)
                      </p>
                      {selectedRate && !ratesStale && (
                        <span className="font-mono text-xs font-bold text-emerald-400">
                          {isFreeShipping ? "FREE" : `$${Number(selectedRate.price_aud).toFixed(2)} AUD`}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <div className="relative min-w-0 flex-1 scroll-mb-40">
                        <label htmlFor="shipping-postcode" className="mb-1 block text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                          Delivery postcode
                        </label>
                        <Input
                          id="shipping-postcode"
                          placeholder="e.g. 4000"
                          inputMode="numeric"
                          autoComplete="postal-code"
                          maxLength={4}
                          value={shippingPostcode}
                          onChange={(event) => {
                            setShippingPostcode(event.target.value.replace(/\D/g, "").slice(0, 4));
                            setShippingError("");
                          }}
                          onFocus={(event) => scrollCheckoutFieldIntoView(event.currentTarget)}
                          className="h-11 scroll-mb-40 rounded-none bg-background/50 border-border text-sm"
                        />
                      </div>
                      <Button
                        type="button"
                        onClick={calculateShipping}
                        disabled={shippingLoading || shippingPostcode.length !== 4}
                        variant="outline"
                        className="mt-[21px] h-11 shrink-0 rounded-none border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground text-[10px] font-bold uppercase tracking-wider px-3"
                      >
                        {shippingLoading ? "Calculating…" : "Calculate"}
                      </Button>
                    </div>

                    {shippingError && (
                      <p className="flex items-center gap-1.5 text-[10px] font-medium text-destructive" role="alert">
                        <AlertCircle className="h-3 w-3 shrink-0" /> {shippingError}
                      </p>
                    )}

                    {!ratesStale && shippingRates.length > 0 && (
                      <div className="space-y-1.5" aria-label="AusPost shipping options">
                        {shippingRates.map((rate) => (
                          <label
                            key={rate.code}
                            className={`flex cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-xs transition-colors ${
                              selectedShippingCode === rate.code ? "border-primary bg-primary/5" : "border-border/40 hover:border-border"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <input
                                type="radio"
                                name="shipping-rate"
                                value={rate.code}
                                checked={selectedShippingCode === rate.code}
                                onChange={() => {
                                  selectionChanged();
                                  setSelectedShippingCode(rate.code);
                                  setShippingError("");
                                }}
                                className="h-3.5 w-3.5 shrink-0 accent-primary"
                              />
                              <span className="min-w-0">
                                <span className="block font-bold text-foreground">{rate.name}</span>
                                {rate.delivery_time && <span className="block text-[10px] leading-4 text-muted-foreground">{rate.delivery_time}</span>}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono font-bold text-accent">
                              {isFreeShipping ? "FREE" : `$${Number(rate.price_aud).toFixed(2)}`}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    {ratesStale && shippingRates.length > 0 && (
                      <p className="text-[10px] font-medium text-amber-400">Cart or postcode changed — recalculate shipping.</p>
                    )}

                    <p className="text-[10px] leading-relaxed text-muted-foreground">
                      Rates and delivery estimates come from Australia Post PAC. Your full delivery address is collected securely in Stripe Checkout.
                    </p>
                  </div>
                  )}

                  <div className="mb-4 border border-border/40 bg-background/35 p-3">
                    <label htmlFor="promo-code" className="mb-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                      <Tag className="h-3 w-3 text-primary" /> Promo code
                    </label>
                    {appliedPromoIsCurrent ? (
                      <div className="flex items-center justify-between gap-3 border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-bold text-emerald-400">{appliedPromo.code}</p>
                          <p className="truncate text-[10px] text-muted-foreground">{appliedPromo.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setAppliedPromo(null); setPromoInput(""); setCheckoutNotice(""); }}
                          className="flex h-10 w-10 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
                          aria-label={`Remove promo code ${appliedPromo.code}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Input
                          id="promo-code"
                          value={promoInput}
                          onChange={(event) => setPromoInput(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32))}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              applyPromoCode();
                            }
                          }}
                          autoComplete="off"
                          placeholder="Enter code"
                          className="h-11 rounded-none border-border bg-background/60 font-mono uppercase"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={applyingPromo || !promoInput.trim()}
                          onClick={applyPromoCode}
                          className="h-11 shrink-0 rounded-none border-primary/40 px-4 text-[10px] font-bold uppercase tracking-wider text-primary"
                        >
                          {applyingPromo ? "Checking…" : "Apply"}
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Order summary. Deliberately absent from the product grid —
                      browsing shows the sticker price, tax is disclosed here. */}
                  <div id="gear-summary" tabIndex={-1} className="gear-summary mb-5 space-y-2">
                    <h3 className="gear-heading">Order summary</h3>
                    {awaitingRate && (
                      <button className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold text-accent" onClick={() => goToCartSection("shipping-postcode")}>
                        Calculate shipping <ChevronRight size={16} />
                      </button>
                    )}
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="font-mono tabular-nums">${cartSubtotal.toFixed(2)}</span>
                    </div>
                    {!hasNoDeliveryCharge && (isFixedShipping || (selectedRate && !ratesStale)) && checkoutTotals.shippingCents > 0 && (
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Shipping</span>
                        <span className="font-mono tabular-nums">${fromCents(checkoutTotals.shippingCents).toFixed(2)}</span>
                      </div>
                    )}
                    {!hasNoDeliveryCharge && (isFixedShipping || (selectedRate && !ratesStale)) && checkoutTotals.freeShippingApplied && (
                      <div className="flex items-center justify-between text-xs text-accent">
                        <span>Shipping</span>
                        <span className="font-mono">FREE</span>
                      </div>
                    )}
                    {promoDiscountCents > 0 && (
                      <div className="flex items-center justify-between text-xs text-emerald-400">
                        <span>Promo ({appliedPromo.code})</span>
                        <span className="font-mono tabular-nums">−${fromCents(promoDiscountCents).toFixed(2)}</span>
                      </div>
                    )}
                    {checkoutTotals.gstCents > 0 && (
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {checkoutTotals.gstLabel} ({checkoutTotals.gstRatePercent}%)
                          {checkoutTotals.gstIncluded && <span className="ml-1 opacity-60">included</span>}
                        </span>
                        <span className="font-mono tabular-nums">${fromCents(checkoutTotals.gstCents).toFixed(2)}</span>
                      </div>
                    )}
                    {checkoutTotals.cardFeeCents > 0 && !checkoutTotals.cardFeeIncluded && (
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{checkoutTotals.cardFeeLabel}</span>
                        <span className="font-mono tabular-nums">${fromCents(checkoutTotals.cardFeeCents).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1.5 text-base font-bold uppercase tracking-wider">
                      <span>{awaitingRate ? "Before shipping" : "Total"}</span>
                      <span className="text-accent font-mono tracking-tight text-lg">
                        ${fromCents(checkoutTotalCents).toFixed(2)} AUD
                      </span>
                    </div>
                  </div>

                  <h3 id="gear-details" tabIndex={-1} className="gear-heading">Contact details</h3>
                  <form onSubmit={handleCheckout} className="grid gap-3 scroll-mb-40">
                    {checkoutError && (
                      <p className="border border-destructive/50 bg-destructive/10 p-3 text-xs font-semibold text-foreground flex items-center gap-2" role="alert" aria-live="polite">
                        <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0" />
                        <span>{checkoutError}</span>
                      </p>
                    )}
                    {checkoutNotice && (
                      <p className="border border-sky-500/40 bg-sky-500/10 p-3 text-xs font-medium text-slate-200 flex items-center gap-2" role="status">
                        <Info className="h-4 w-4 text-sky-400 flex-shrink-0" />
                        <span>{checkoutNotice}</span>
                      </p>
                    )}

                    <div className="relative scroll-mb-40">
                      <label htmlFor="checkout-name" className="mb-1 block text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Full name (required)</label>
                      <User className="absolute left-3 bottom-3.5 pointer-events-none h-4 w-4 text-slate-400" />
                      <Input
                        id="checkout-name"
                        required
                        autoComplete="name"
                        placeholder="Your full name"
                        value={checkoutName}
                        onChange={(e) => setCheckoutName(e.target.value)}
                        onFocus={(event) => scrollCheckoutFieldIntoView(event.currentTarget)}
                        className="h-11 scroll-mb-40 pl-9 rounded-none bg-background/50 border-border focus-visible:ring-primary text-foreground"
                      />
                    </div>
                    <div className="relative scroll-mb-40">
                      <label htmlFor="checkout-email" className="mb-1 block text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Receipt email (required)</label>
                      <Mail className="absolute left-3 bottom-3.5 pointer-events-none h-4 w-4 text-slate-400" />
                      <Input
                        id="checkout-email"
                        required
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="Receipt email address"
                        value={checkoutEmail}
                        onChange={(e) => setCheckoutEmail(e.target.value)}
                        onFocus={(event) => scrollCheckoutFieldIntoView(event.currentTarget)}
                        className="h-11 scroll-mb-40 pl-9 rounded-none bg-background/50 border-border focus-visible:ring-primary"
                      />
                    </div>

                    <Button
                      type="submit"
                      disabled={checkingOut || overLineLimit || cannotFulfil || awaitingRate}
                      className="mt-2 min-h-12 h-auto w-full whitespace-normal text-sm font-semibold"
                    >
                      <CreditCard className="h-4 w-4" />
                      {checkingOut
                        ? "Connecting to Stripe..."
                        : cannotFulfil
                          ? "Not available outside Australia"
                          : isPickup
                            ? `Checkout • $${fromCents(checkoutTotalCents).toFixed(2)} AUD`
                            : !isFixedShipping && cartNeedsShipping && (ratesStale || !selectedRate)
                              ? "Calculate shipping to continue"
                              : `Checkout • $${fromCents(checkoutTotalCents).toFixed(2)} AUD`}
                    </Button>
                    <p className="flex items-center justify-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      <Lock className="h-3 w-3 text-emerald-400" /> Secure checkout by Stripe
                    </p>
                  </form>
                </div>
              )}
              </div>
            </Dialog.Content>
          )}
        </Dialog.Portal>
      </Dialog.Root>

      {showCartShortcut && !cartOpen && !quickViewProduct && cartCount > 0 && (
        <button onClick={() => { lightImpact(); openPanel(); }} className="gear-cart-float">
          <ShoppingCart size={17} /> Cart ({cartCount}) <span key={cartSubtotal}>${cartSubtotal.toFixed(2)}</span>
        </button>
      )}
    </main>
  );
}
