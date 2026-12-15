import React from "react";

export default function SectionHeader({ eyebrow, title, children, number }) {
  return (
    <div className="mb-8 max-w-3xl md:mb-10">
      <div className="mb-3 flex items-center gap-3 text-accent">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current">
          <path d="M12 0 14 9 19 5 15 10 24 12 15 14 19 19 14 15 12 24 10 15 5 19 9 14 0 12 9 10 5 5 10 9Z" />
        </svg>
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.17em]">{eyebrow}</p>}
        <span className="h-px flex-1 bg-gradient-to-r from-accent/60 to-transparent" />
        {number != null && <span className="font-display tabular-nums text-muted-foreground">{String(number).padStart(2, "0")}</span>}
      </div>
      <h2 className="text-balance font-display text-[clamp(2.3rem,5vw,4rem)] font-semibold uppercase leading-[1.06] tracking-tight text-foreground">
        {title}
      </h2>
      {children && <div className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">{children}</div>}
    </div>
  );
}
