import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { lightImpact, selectionChanged } from "@/lib/native/haptics";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { hideBrokenImage } from "@/lib/img-fallback";

export default function MerchSection({ settings }) {
  // Share the storefront cache and respect its published order. This section
  // only mounts when LazySection brings it near the viewport.
  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => base44.entities.Product.list("sort_order", 50),
    enabled: appParams.hasBase44Config,
    staleTime: 60_000,
    retry: false,
    meta: { silent: true },
  });
  const reel = React.useRef(null);
  const [photo, setPhoto] = React.useState(0);
  const previews = products
    .filter(product => product.is_active !== false && (product.image_url || product.image_url_2))
    .slice(0, 3);

  const showPhoto = (index) => {
    const target = reel.current?.children[index];
    if (!target) return;
    selectionChanged();
    reel.current.scrollTo({
      left: target.offsetLeft,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };
  const onReelScroll = (event) => {
    const rail = event.currentTarget;
    if (rail.scrollWidth <= rail.clientWidth) return;
    const fraction = rail.scrollLeft / (rail.scrollWidth - rail.clientWidth);
    setPhoto(Math.max(0, Math.min(previews.length - 1, Math.round(fraction * (previews.length - 1)))));
  };

  return (
    <section id="merch" aria-labelledby="merch-heading" className="relative overflow-hidden px-5 py-16 md:px-8 md:py-24">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl border border-amber-200/30 bg-[linear-gradient(115deg,#2c1e29f5,#101d36f5_36%,#061125f7)] shadow-[0_22px_60px_#0006]">
        <div className="pointer-events-none absolute inset-y-0 -left-28 w-1/3 -skew-x-12 border-r border-amber-200/30 bg-[repeating-linear-gradient(90deg,#ffffff08_0px_1px,transparent_1px_7px)] shadow-[7px_0_#e654322e,13px_0_#ffac5a12]" aria-hidden="true" />
        <div className="relative grid items-center gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(16rem,1fr)_2fr] lg:gap-8 lg:p-10">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-amber-200">
              <Sparkles size={16} /> Official supporter gear
            </p>
            <h2 id="merch-heading" className="mt-3 -skew-x-6 font-display text-4xl uppercase leading-tight tracking-tight text-amber-50 sm:text-5xl">
              {settings?.merch_heading || "Merch Store"}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              {settings?.merch_description || "Wear your colours in Las Vegas. Find official Rugby League Takeover gear for match day and beyond."}
            </p>
            <Link
              to="/store"
              onClick={() => lightImpact()}
              className="group mt-6 inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-gradient-to-r from-amber-100 to-amber-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110 motion-safe:active:scale-95"
            >
              Browse store
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          {previews.length > 0 ? (
            <div className="min-w-0 lg:border-l lg:border-dashed lg:border-amber-200/25 lg:pl-8">
            <div
              ref={reel}
              onScroll={onReelScroll}
              className="relative flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pt-2 [scrollbar-width:none] sm:justify-center"
            >
              {previews.map(product => (
                <Link
                  key={product.id}
                  to={`/store?product=${encodeURIComponent(product.id)}`}
                  onClick={() => lightImpact()}
                  className="group w-[76%] max-w-72 shrink-0 snap-start rounded-xl border border-white/15 bg-slate-950/60 pb-3 transition duration-300 focus-visible:outline-offset-[-3px] hover:border-amber-200/70 motion-safe:hover:-translate-y-1 motion-safe:active:scale-[.98] sm:w-auto sm:min-w-0 sm:flex-1"
                >
                  <div className="relative aspect-square overflow-hidden rounded-t-xl bg-white">
                    <img
                      src={product.image_url || product.image_url_2}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      onError={hideBrokenImage}
                      className="h-full w-full object-contain transition-transform duration-500 motion-safe:group-hover:scale-105"
                    />
                    <span className="absolute bottom-2 right-2 rounded-md border border-white/20 bg-background/90 p-1.5">
                      <ArrowUpRight size={16} />
                    </span>
                  </div>
                  <h3 className="mt-3 line-clamp-2 px-3 font-display text-lg uppercase leading-6 group-hover:text-amber-200">{product.name}</h3>
                  <p className="mt-1 px-3 text-sm font-semibold tabular-nums text-amber-200">
                    {product.coming_soon ? "Coming soon" : Number(product.stock_quantity) <= 0 ? "Sold out" : `$${Number(product.price_aud || 0).toFixed(2)} AUD`}
                  </p>
                </Link>
              ))}
            </div>
            {previews.length > 1 && (
              <div role="group" aria-label="Merchandise previews" className="flex items-center justify-center sm:hidden">
                {previews.map((product, index) => (
                  <button
                    key={product.id}
                    type="button"
                    className="grid h-11 w-11 place-items-center"
                    onClick={() => showPhoto(index)}
                    aria-label={`Show ${product.name}`}
                    aria-pressed={photo === index}
                  >
                    <span className={`h-1 rounded-full transition-all ${photo === index ? "w-8 bg-amber-200" : "w-4 bg-white/40"}`} />
                  </button>
                ))}
              </div>
            )}
            </div>
          ) : (
            <div aria-hidden="true" className="hidden items-center justify-center border-l border-dashed border-amber-200/25 lg:flex">
              <img src={settings?.site_logo_url || "/icons/icon-192.png"} loading="lazy" alt="" className="max-h-52 max-w-full object-contain" onError={hideBrokenImage} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
