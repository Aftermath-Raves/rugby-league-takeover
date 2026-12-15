import React, { memo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import BackgroundVideo, { DEFAULT_BACKGROUND_VIDEO_SOURCES } from "@/components/public/BackgroundVideo";
import "./supporter.css";

// Fine-line rosette engraved behind the ticket. Light moves on this layer
// alone, so text, form controls and the live QR never tilt or distort.
export const TicketFoil = memo(function TicketFoil() {
  const foil = useRef(null);
  useEffect(() => {
    const surface = foil.current;
    const ticket = surface?.parentElement;
    if (!ticket) return undefined;
    const allowed = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      surface.style.removeProperty("--light-x");
      surface.style.removeProperty("--light-y");
    };
    const follow = (event) => {
      if (!allowed.matches || event.pointerType === "touch") return;
      const { clientX, clientY } = event;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { left, top } = ticket.getBoundingClientRect();
        surface.style.setProperty("--light-x", `${clientX - left}px`);
        surface.style.setProperty("--light-y", `${clientY - top}px`);
      });
    };
    ticket.addEventListener("pointermove", follow);
    ticket.addEventListener("pointerleave", reset);
    return () => {
      reset();
      ticket.removeEventListener("pointermove", follow);
      ticket.removeEventListener("pointerleave", reset);
    };
  }, []);

  return (
    <div className="supporter-foil" ref={foil} aria-hidden="true">
      <svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeWidth=".45" focusable="false">
        {Array.from({ length: 36 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 5})`}>
            <ellipse rx="98" ry="43" />
            <ellipse rx="66" ry="27" />
          </g>
        ))}
        <circle r="94" strokeWidth="1.5" strokeDasharray="1 2" />
        <circle r="36" />
        <circle r="23" strokeWidth="1" />
        <path d="M0 -21 3 -5 12 -12 5 -3 21 0 5 3 12 12 3 5 0 21 -3 5 -12 12 -5 3 -21 0 -5 -3 -12 -12 -3 -5Z" fill="currentColor" />
      </svg>
    </div>
  );
});

// Account and sign-in pages render outside PublicLayout. Share its cached
// settings and playback preferences without covering the forms with a FAB.
export default function SupporterBackdrop({ children }) {
  const { data } = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    staleTime: 5 * 60 * 1000,
  });
  const settings = data?.[0];
  const sources = settings?.background_video_urls;
  return (
    <main className="supporter-shell min-h-dvh">
      <BackgroundVideo sources={sources?.length ? sources : DEFAULT_BACKGROUND_VIDEO_SOURCES} />
      <div aria-hidden="true" className="supporter-scrim" />
      <div className="supporter-content">
        {children(settings?.site_logo_url || "/icons/icon-192.png")}
      </div>
    </main>
  );
}
