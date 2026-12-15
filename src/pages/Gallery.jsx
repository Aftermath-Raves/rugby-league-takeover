import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { ArrowLeft, Images, Play, ExternalLink, X, ChevronLeft, ChevronRight, Camera, Film, Maximize2 } from "lucide-react";
import BackgroundVideo, { DEFAULT_BACKGROUND_VIDEO_SOURCES } from "@/components/public/BackgroundVideo";
import { hideBrokenImage } from "@/lib/img-fallback";
import { localGalleryPoster } from "@/lib/gallery-posters";
import { galleryFrameUrl, galleryMedia } from "@/lib/gallery-media";
import { safeUserHref } from "@/lib/safe-url";
import { lightImpact, selectionChanged } from "@/lib/native/haptics";
import "@/components/public/editorial.css";
import "@/components/public/gallery-posters.css";

const YoutubeIcon = ({ className }) => <svg className={className} viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1C4.5 20.5 12 20.5 12 20.5s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.5 31.5 0 0 0 24 12a31.5 31.5 0 0 0-.5-5.8zM9.7 15.5V8.5l6.3 3.5-6.3 3.5z"/></svg>;
const FacebookIcon = ({ className }) => <svg className={className} viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07z"/></svg>;

const TYPE_ICONS = { photo: Camera, video: Film, youtube: YoutubeIcon, facebook: FacebookIcon };
const TYPE_LABELS = { photo: "Photo", video: "Video", youtube: "YouTube", facebook: "Facebook" };

function MediaBadge({ type }) {
  const Icon = TYPE_ICONS[type] || Images;
  return (
    <span className="flex items-center gap-1 w-fit rounded-md border border-white/20 bg-black/75 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
      <Icon className="h-3 w-3" /> {TYPE_LABELS[type] || type}
    </span>
  );
}

// Tiles, the lightbox filmstrip and the full player share the same fallbacks.
// A failed custom poster must never hide a valid still from the same clip.
function useArtwork(item, fullSize = false) {
  const media = galleryMedia(item, localGalleryPoster);
  const [failed, setFailed] = useState([]);
  const sources = fullSize && item.media_type === "photo"
    ? [media.source, ...media.posters] : media.posters;
  const poster = sources.find(src => src && !failed.includes(src));
  const rejectPoster = (event) => {
    hideBrokenImage(event);
    setFailed(list => list.includes(poster) ? list : [...list, poster]);
  };
  return { ...media, poster, rejectPoster, retryPoster: () => setFailed([]) };
}

function FilmstripImage({ item }) {
  const { poster, rejectPoster } = useArtwork(item);
  return poster ? (
    <img key={poster} className="absolute inset-0 h-full w-full object-cover" src={poster} alt="" onError={rejectPoster} />
  ) : null;
}

function GalleryCard({ item, onClick, index }) {
  const { poster, rejectPoster, upload } = useArtwork(item);
  const title = item.title || item.event_label || TYPE_LABELS[item.media_type];
  const video = useRef(null);
  const hovering = useRef(false);
  const [showFrame, setShowFrame] = useState(false);

  // Static posters paint on iOS even when WebKit refuses to buffer a frame.
  // Future uploads without a poster can still show a frame if decoding works.
  // Never start every video in a long gallery or require playback on scroll.
  useEffect(() => {
    const node = video.current;
    if (!node || poster || !upload || navigator.connection?.saveData || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (node.hasAttribute("src")) return;
      node.preload = "metadata";
      node.src = galleryFrameUrl(upload);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [upload, poster]);

  const stopPreview = () => {
    hovering.current = false;
    video.current?.pause();
    if (poster) setShowFrame(false);
  };
  const preview = (event) => {
    if (!video.current || event.pointerType !== "mouse" || navigator.connection?.saveData) return;
    if (!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    try { if (localStorage.getItem("rlt_bg_video_paused") === "1") return; } catch { return; }
    // No looping preview or audio. The full player still requires a click.
    hovering.current = true;
    if (!video.current.hasAttribute("src")) video.current.src = upload;
    video.current.muted = true;
    video.current.play()?.catch(stopPreview);
  };
  return (
    <button
      type="button"
      className="group rlt-photo-tile"
      aria-label={`View ${title}, item ${index + 1}`}
      aria-haspopup="dialog"
      onPointerEnter={preview}
      onPointerLeave={stopPreview}
      onPointerCancel={stopPreview}
      onClick={() => { stopPreview(); lightImpact(); onClick(); }}
    >
      <span className="rlt-gallery-backing" aria-hidden="true">
        {item.media_type === "photo" ? <Images size={32} /> : <img src="/icons/icon-192.png" alt="" />}
      </span>
      {poster && (
        <img
          key={poster}
          src={poster}
          alt=""
          loading={index === 0 ? "eager" : "lazy"}
          decoding="async"
          onError={rejectPoster}
          className="rlt-gallery-still absolute inset-0 h-full w-full object-cover"
        />
      )}
      {upload && (!poster || window.matchMedia("(any-hover: hover)").matches) && (
        <video
          ref={video}
          onLoadedData={(event) => {
            if (!poster && event.currentTarget.readyState >= 2) setShowFrame(true);
          }}
          onPlaying={() => {
            if (hovering.current) setShowFrame(true);
            else stopPreview();
          }}
          onError={() => setShowFrame(false)}
          onEnded={stopPreview}
          onTimeUpdate={(event) => {
            if (event.currentTarget.currentTime >= 4) {
              stopPreview();
              event.currentTarget.currentTime = 0;
            }
          }}
          preload="none"
          muted
          playsInline
          aria-hidden="true"
          data-frame={showFrame}
          className="rlt-gallery-preview absolute inset-0 h-full w-full object-cover"
        />
      )}
      <span className="rlt-gallery-tag absolute left-2 top-2 md:left-3 md:top-3">
        <MediaBadge type={item.media_type} />
      </span>
      {item.media_type === "photo" ? (
        <span className="rlt-photo-expand" aria-hidden="true"><Maximize2 size={16} /></span>
      ) : (
        <span className="rlt-photo-play absolute inset-0 m-auto grid h-9 w-9 place-items-center rounded-full border border-white/40 bg-black/60 text-white md:h-12 md:w-12">
          <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
        </span>
      )}
      <span className="rlt-photo-label absolute inset-x-0 bottom-0 p-2.5 [overflow-wrap:anywhere] md:p-4">
        {item.event_label && (
          <span className="block truncate text-[10px] font-bold uppercase tracking-wide text-amber-200">{item.event_label}</span>
        )}
        {item.title && (
          <span className={`mt-1 block truncate font-semibold text-white ${index ? "text-sm md:text-base" : "font-display text-xl uppercase md:text-4xl"}`}>{item.title}</span>
        )}
      </span>
    </button>
  );
}

function Media({ item, onStep }) {
  const [failed, setFailed] = useState(false);
  const start = useRef(null);
  const { source, upload, youtubeId: ytId, poster, rejectPoster, retryPoster } = useArtwork(item, true);
  const facebook = item.media_type === "facebook" && safeUserHref(item.embed_url);
  if (item.media_type === "photo" && poster) {
    return (
      <img
        key={poster}
        src={poster}
        alt={item.title || item.event_label || "Event photo"}
        onError={rejectPoster}
        className="h-full w-full [touch-action:pan-y_pinch-zoom] object-contain"
        onTouchStart={(event) => { start.current = event.touches.length === 1 ? event.touches[0] : null; }}
        onTouchCancel={() => { start.current = null; }}
        onTouchEnd={(event) => {
          if (!start.current || event.touches.length) return;
          const dx = event.changedTouches[0].clientX - start.current.clientX;
          const dy = event.changedTouches[0].clientY - start.current.clientY;
          start.current = null;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onStep(dx < 0 ? 1 : -1);
        }}
      />
    );
  }
  if (!failed && upload) {
    return (
      <>
        {/* The native poster attribute doesn't fire an image error on the player.
            Probe the same cached URL so a bad thumbnail can advance to a local still. */}
        {poster && <img key={poster} src={poster} alt="" hidden onError={rejectPoster} />}
        <video
          src={upload}
          onError={() => setFailed(true)}
          poster={poster}
          aria-label={item.title || "Event video"}
          controls autoPlay playsInline preload="metadata"
          className="h-full w-full object-contain"
        />
      </>
    );
  }
  if (ytId) {
    return (
      <iframe
        src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
        title={item.title || "YouTube"}
        allow="autoplay; fullscreen"
        allowFullScreen
        className="h-full w-full"
      />
    );
  }
  if (facebook) {
    return (
      <a href={facebook} target="_blank" rel="noopener noreferrer" className="rlt-read-link">
        <ExternalLink size={18} /> Watch on Facebook
      </a>
    );
  }
  return (
    <div role="status" className="text-center">
      <p className="mb-3 text-sm">This item couldn’t be loaded.</p>
      {(failed || (item.media_type === "photo" && source)) && (
        <button type="button" className="rlt-read-link" onClick={() => { setFailed(false); retryPoster(); }}>Try again</button>
      )}
    </div>
  );
}

function MediaLightbox({ items, index, onClose, onSelect: selectItem }) {
  const item = items[index];
  const opener = useRef(null);
  const firstThumb = Math.max(0, Math.min(index - 2, items.length - 5));
  const [direction, setDirection] = useState(0);
  const onSelect = (next, step = Math.sign(next - index)) => {
    if (next === index) return;
    setDirection(step);
    selectItem(next);
  };
  const onStep = (step) => {
    onSelect((index + step + items.length) % items.length, step);
  };
  if (!item) return null;

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="rlt-cinema fixed inset-0 z-[500] bg-black/95" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-0 z-[501] mx-auto flex h-dvh max-w-6xl flex-col gap-2 px-3 pb-[calc(.5rem+var(--safe-bottom))] pt-[calc(.5rem+var(--safe-top))] sm:px-6"
          onOpenAutoFocus={() => { opener.current = document.activeElement; }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus?.({ preventScroll: true });
          }}
          onKeyDown={(event) => {
            // Keep the native player's seek controls intact.
            if (event.target.tagName === "VIDEO" || event.altKey || event.metaKey || event.ctrlKey) return;
            if (event.key === "ArrowLeft") onStep(-1);
            if (event.key === "ArrowRight") onStep(1);
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-3">
            <MediaBadge type={item.media_type} />
            <p className="mr-auto min-w-0 truncate text-sm font-semibold text-accent">{item.event_label}</p>
            <Dialog.Close type="button" className="rlt-read-link" aria-label="Close gallery"><X size={18} /></Dialog.Close>
          </div>
          <div className="rlt-lightbox-preview flex min-h-0 flex-1 items-center justify-center" key={item.id} data-direction={direction}>
            <Media item={item} onStep={onStep} />
          </div>
          <div className="flex shrink-0 items-center justify-between gap-2">
            {items.length > 1 && (
              <button type="button" onClick={() => onStep(-1)} className="rlt-read-link" aria-label="Previous item"><ChevronLeft /></button>
            )}
            <div className="mx-auto min-w-0 text-center" aria-live="polite" aria-atomic="true">
              <Dialog.Title className="max-h-[15dvh] overflow-y-auto text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">
                {item.title || TYPE_LABELS[item.media_type]}
              </Dialog.Title>
              <p className="text-xs font-medium tabular-nums text-accent">{index + 1} of {items.length}</p>
            </div>
            {items.length > 1 && (
              <button type="button" onClick={() => onStep(1)} className="rlt-read-link" aria-label="Next item"><ChevronRight /></button>
            )}
          </div>
          {items.length > 1 && (
            <nav className="rlt-lightbox-strip mx-auto flex shrink-0 items-center justify-center gap-1 [@media(max-height:490px)]:hidden" aria-label="Jump to an item">
              {items.slice(firstThumb, firstThumb + 5).map((entry, offset) => {
                const n = firstThumb + offset;
                return (
                  <button
                    type="button"
                    key={entry.id}
                    onClick={() => onSelect(n)}
                    aria-label={`Show item ${n + 1}`}
                    aria-current={n === index ? "true" : undefined}
                    className={`relative grid h-11 w-11 place-items-center overflow-hidden rounded-md border-2 text-sm sm:w-16 ${n === index ? "border-accent" : "border-transparent opacity-65 hover:opacity-100"}`}
                  >
                    {n + 1}
                    <FilmstripImage item={entry} />
                  </button>
                );
              })}
            </nav>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const ALL = "";
const eventName = (item) => (item.event_label || "").trim().replace(/\s+/g, " ");
const TYPE_FILTERS = [
  { key: ALL, label: "All", icon: Images },
  { key: "photo", label: "Photos", icon: Camera },
  { key: "video", label: "Videos", icon: Film },
  { key: "youtube", label: "YouTube", icon: YoutubeIcon },
  { key: "facebook", label: "Facebook", icon: FacebookIcon },
];

export default function Gallery() {
  const [selectedId, setSelectedId] = useState(null);
  const [filterEvent, setFilterEvent] = useState(ALL);
  const [filterType, setFilterType] = useState(ALL);
  const { data: items = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["gallery"],
    queryFn: () => base44.entities.GalleryItem.filter({ is_published: true }, "sort_order", 500),
  });
  const { data: settingsRecords = [] } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });

  const sources = settingsRecords[0]?.background_video_urls;
  const events = Array.from(new Set(items.map(eventName).filter(Boolean)));
  const availableTypes = new Set(items.map((item) => item.media_type));
  const selection = items.filter((item) => !filterEvent || eventName(item) === filterEvent);
  const filtered = selection.filter((item) => !filterType || item.media_type === filterType);
  const selectedIndex = filtered.findIndex((item) => item.id === selectedId);
  const clearFilters = () => {
    setFilterEvent(ALL);
    setFilterType(ALL);
  };

  return (
    <main className="rlt-reading-page relative min-h-dvh overflow-clip bg-background px-4 pb-24 pt-[calc(6.5rem+env(safe-area-inset-top,0px))] text-foreground md:px-8">
      <BackgroundVideo sources={sources?.length ? sources : DEFAULT_BACKGROUND_VIDEO_SOURCES} />
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-background/80 to-background/20" />
      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <header className="rlt-masthead">
            <p>Previous events</p>
            <h1>Vegas <span>gallery</span></h1>
            <p>Photos, videos and highlights from takeover week.</p>
          </header>
          <div className="hidden md:block"><Link to="/" className="rlt-read-link"><ArrowLeft size={16} /> Home</Link></div>
        </div>

        {items.length > 0 && (
          <section aria-label="Gallery filters" className="rlt-gallery-tools rlt-read-panel mb-4 flex flex-wrap items-center gap-3 p-3 sm:p-4">
            {events.length > 0 && (
              <select
                className="h-12 w-full min-w-0 truncate rounded-xl border border-border bg-background px-3 sm:w-auto sm:max-w-xs"
                aria-label="Filter by event"
                value={filterEvent}
                onChange={(event) => {
                  setFilterEvent(event.target.value);
                  selectionChanged();
                  setFilterType(ALL);
                }}
              >
                <option value={ALL}>All events</option>
                {events.map((label) => <option value={label} key={label}>{label}</option>)}
              </select>
            )}
            {availableTypes.size > 1 && (
              <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label="Filter by media type">
                {TYPE_FILTERS.filter(({ key }) => !key || selection.some((item) => item.media_type === key)).map(({ key, label, icon: Icon }) => (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={filterType === key}
                    className="rlt-read-link"
                    onClick={() => { if (key !== filterType) selectionChanged(); setFilterType(key); }}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            )}
            <span role="status" className="rlt-result-count ml-auto">
              {filtered.length} {filtered.length === 1 ? "item" : "items"}
            </span>
            {(filterEvent || filterType) && (
              <button type="button" className="rlt-read-link" onClick={clearFilters}><X size={14} /> Reset</button>
            )}
          </section>
        )}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" role="status" aria-label="Loading gallery">
            {Array.from({ length: 9 }, (_, index) => (
              <div key={index} className="rlt-photo-tile animate-pulse" />
            ))}
          </div>
        ) : isError && !items.length ? (
          <div className="rlt-read-panel p-8 text-center">
            <p role="alert">The gallery couldn’t load.</p>
            <button type="button" className="rlt-read-link mt-4" onClick={() => refetch()}>Try again</button>
          </div>
        ) : !filtered.length ? (
          <div className="rlt-read-panel p-8 text-center md:p-14">
            <Images className="mx-auto mb-4 h-10 w-10 text-accent" />
            <h2 className="font-display text-2xl uppercase">{items.length ? "No items match your filters" : "No gallery items yet"}</h2>
            {items.length ? (
              <button type="button" className="rlt-read-link mt-4" onClick={clearFilters}>Clear filters</button>
            ) : <p className="mt-2 text-sm text-muted-foreground">Check back after the next event.</p>}
          </div>
        ) : (
          <div className="rlt-photo-grid grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item, index) => (
              <GalleryCard key={JSON.stringify([item.id, item.media_url, item.embed_url, item.thumbnail_url])} index={index} item={item} onClick={() => setSelectedId(item.id)} />
            ))}
          </div>
        )}
      </div>
      {selectedIndex >= 0 && (
        <MediaLightbox
          items={filtered}
          index={selectedIndex}
          onClose={() => setSelectedId(null)}
          onSelect={(index) => {
            if (filtered[index].id !== selectedId) selectionChanged();
            setSelectedId(filtered[index].id);
          }}
        />
      )}
    </main>
  );
}
