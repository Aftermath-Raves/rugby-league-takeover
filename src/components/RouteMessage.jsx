import React from "react";
import { ArrowLeft, CircleHelp } from "lucide-react";
import { Link } from "react-router-dom";

export default function RouteMessage({ eyebrow, title, children }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,#172947,transparent_75%)] p-5 text-center">
      <section className="w-full max-w-md rounded-2xl border border-input bg-card/90 p-6 shadow-2xl sm:p-9">
        <img src="/icons/icon-192.png" alt="Rugby League Takeover" width="80" height="80" className="mx-auto mb-5" />
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">{eyebrow}</p>
        <h1 className="my-3 font-display text-4xl font-semibold uppercase">{title}</h1>
        <p className="text-pretty leading-relaxed text-muted-foreground">{children}</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-4 border-t border-dashed border-input pt-6 text-sm font-bold">
          <Link to="/" className="rlt-signup gap-2"><ArrowLeft size={17} /> Back to home</Link>
          <Link to="/faq" className="flex min-h-11 items-center gap-2 hover:text-accent"><CircleHelp size={17} /> FAQs</Link>
        </div>
      </section>
    </main>
  );
}
