import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Expand, X, ZoomIn, ZoomOut } from "lucide-react";
import { lightImpact, selectionChanged } from "@/lib/native/haptics";

const isVideo = (url, type) => {
  if (type === "video") return true;
  const ext = String(url || "").split("?")[0].split(".").pop()?.toLowerCase();
  return ["mp4", "webm", "mov", "ogg"].includes(ext);
};

// The same image viewer works from a collapsed card, a nested reply, a
// dialog or a kit listing. Portal outside all transformed/scrolling cards.
export function CommunityPhoto({ url, alt = "Attachment", jersey = false }) {
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return jersey ? null : <span className="px-3 py-2 text-xs text-muted-foreground">Image unavailable</span>;
  return (
    <Dialog.Root open={open} onOpenChange={(show) => {
      setOpen(show);
      if (show) { lightImpact(); setZoomed(false); }
    }}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={jersey ? "community-photo absolute inset-0" : "community-photo relative max-w-full"}
          aria-label={"Expand " + alt.toLowerCase()}
        >
          <img
            src={url}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className={jersey ? "h-full w-full bg-background object-contain" : "block h-auto max-h-[26rem] w-auto max-w-full"}
          />
          <span><Expand size={15} /></span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[380] bg-black/90" />
        <Dialog.Content className="community-viewer" aria-describedby={undefined} onKeyDown={(event) => event.stopPropagation()}>
          <Dialog.Title className="sr-only">{alt}</Dialog.Title>
          <div className="community-viewer-tools">
            <button type="button" aria-label={zoomed ? "Fit image" : "Zoom in"} onClick={() => { selectionChanged(); setZoomed(!zoomed); }}>
              {zoomed ? <ZoomOut size={19} /> : <ZoomIn size={19} />}
              {zoomed ? "Fit" : "2×"}
            </button>
            <Dialog.Close aria-label="Close preview"><X size={20} /></Dialog.Close>
          </div>
          <div className="community-viewer-scroll" onClick={(event) => {
            if (event.currentTarget === event.target) setOpen(false);
          }}>
            <img alt={alt} src={url} data-zoomed={zoomed} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default function ForumMedia({ url, type, className = "" }) {
  if (!url) return null;

  const isVid = isVideo(url, type);

  return (
    <>
      {/* The frame hugs the media instead of boxing it.
          `w-full object-contain` stretched every attachment to the full post
          width and letterboxed it inside a 384px-tall box, so a portrait or
          square photo sat in a wide slab of empty background — the "weird
          formatting" and dead space on image posts. Sizing to the image's own
          aspect ratio removes both, with a cap so one huge upload can't push
          the rest of the thread off screen. */}
      <div className={`community-media mt-3 flex w-fit max-w-full overflow-hidden border border-border bg-black/20 ${className}`}>
        {isVid ? (
          <video
            src={url}
            controls
            playsInline
            preload="metadata"
            className="max-h-[26rem] w-full"
          />
        ) : (
          <CommunityPhoto key={url} url={url} />
        )}
      </div>
    </>
  );
}
