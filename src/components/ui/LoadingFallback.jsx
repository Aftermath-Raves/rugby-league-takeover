import React from "react";

export const LoadingFallback = () => (
  <div role="status" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background text-foreground">
    <img src="/icons/icon-192.png" width="76" height="76" alt="" className="object-contain" />
    <p className="font-display text-xl font-semibold uppercase tracking-wide">Rugby League Takeover</p>
    <span className="h-1 w-24 rounded-full bg-gradient-to-r from-primary to-accent motion-safe:animate-pulse" />
    <span className="sr-only">Loading</span>
  </div>
);
