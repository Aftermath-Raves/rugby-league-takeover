import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, useScroll } from "framer-motion";
import { ArrowRight, X, Share2, Calendar, Clock, User, Check } from "lucide-react";
import { useNativeShare } from "@/hooks/useNativeShare";
import { MarkdownBody } from "@/lib/markdown";
import { plainExcerpt } from "@/lib/markdown";
import "./editorial.css";

function DetailReader({ onClose, title, category, date, author, image, body, readingTime, shareUrl, ctaLabel, onCtaClick, extraContent }) {
  const [shareResult, setShareResult] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const { share, isSharing } = useNativeShare();
  const opener = useRef(null);
  const reader = useRef(null);
  const { scrollYProgress } = useScroll({ container: reader });

  const handleShare = async () => {
    setShareResult("");
    const result = await share({
      title,
      text: plainExcerpt(body, 100),
      url: shareUrl || window.location.href,
    });
    setShareResult(result);
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Overlay className="fixed inset-0 z-[500] bg-black/80 backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in" />
      <Dialog.Content
        aria-describedby={undefined}
        className="rlt-reader fixed inset-x-0 bottom-0 z-[501] mx-auto flex max-h-[min(94dvh,calc(100dvh-var(--safe-top)-1rem))] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-border bg-card pb-safe shadow-2xl cmd-glass cmd-sheet md:bottom-[5dvh] md:max-h-[90dvh] md:rounded-2xl"
        onOpenAutoFocus={() => { opener.current = document.activeElement; }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus?.({ preventScroll: true });
        }}
      >
        <div className="rlt-reader-tools flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2 md:px-7">
          <span className="rlt-byline min-w-0"><span className="truncate">{category || "Details"}</span></span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing}
              className="rlt-read-link"
              aria-live="polite"
            >
              {shareResult === "copied" ? <><Check size={16} /> Copied</> : <><Share2 size={16} /> Share</>}
            </button>
            <Dialog.Close type="button" className="rlt-read-link" aria-label="Close details">
              <X size={18} />
            </Dialog.Close>
          </div>
        </div>
        <div aria-hidden="true" className="h-[3px] w-full shrink-0 bg-white/5">
          <motion.div className="h-full origin-left bg-gradient-to-r from-primary to-accent" style={{ scaleX: scrollYProgress }} />
        </div>
        {shareResult === "failed" && (
          <p role="alert" className="bg-amber-500/10 px-5 py-2 text-sm text-amber-200">Couldn’t share the link. Try again.</p>
        )}

        <div ref={reader} aria-label="Details" role="region" className="relative min-h-0 overflow-y-auto overscroll-contain cmd-scrollbar" tabIndex={0}>
          {image && !imageFailed && (
            <div className="rlt-reader-image">
              <img src={image} alt="" aria-hidden="true" className="rlt-story-bleed" decoding="async" />
              <img src={image} alt="" onError={() => setImageFailed(true)} className="relative mx-auto max-h-[44dvh] w-full object-contain" />
            </div>
          )}
          <div className="rlt-story-body mx-auto max-w-[44rem] space-y-5 px-5 py-6 md:px-9 md:py-8">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
              {date && <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4 text-accent" />{date}</span>}
              {readingTime && <span className="flex items-center gap-1.5"><Clock size={15} />{readingTime}</span>}
              {author && <span className="flex min-w-0 items-center gap-1.5"><User size={15} />By {author}</span>}
            </div>
            <Dialog.Title className="font-display text-3xl font-semibold uppercase leading-[1.12] tracking-tight text-foreground md:text-5xl">
              {title || category || "Details"}
            </Dialog.Title>
            <div className="rlt-article-body text-slate-200">
              {body ? (
                <MarkdownBody text={body} />
              ) : (
                <p className="text-muted-foreground">More details coming soon.</p>
              )}
            </div>
            {extraContent}
            {ctaLabel && (
              <div className="border-t border-dashed border-border pt-5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCtaClick?.();
                  }}
                  className="rlt-reader-action flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-accent-foreground transition-colors hover:bg-amber-200"
                >
                  {ctaLabel}
                  <ArrowRight size={18} />
                </button>
              </div>
            )}
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}

// Escape the layout/paint containment of LazySection on Home. Radix handles
// scroll lock, keyboard focus, outside press, Escape and hiding the background.
export default function PublicDetailSheet({ isOpen, ...props }) {
  if (!isOpen || typeof document === "undefined") return null;
  return createPortal(<DetailReader {...props} />, document.body);
}
