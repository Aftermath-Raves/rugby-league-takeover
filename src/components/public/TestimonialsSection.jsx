import React, { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { selectionChanged, lightImpact, errorImpact, successImpact } from "@/lib/native/haptics";
import useEmblaCarousel from "embla-carousel-react";
import "./vegas-week.css";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Quote, Star, PenLine, Send, CheckCircle2, ArrowLeft, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import SectionHeader from "./SectionHeader";

// NOTE: there is deliberately no hardcoded fallback list here. This section
// previously shipped three invented 5-star reviews attributed to named "fans",
// which went live automatically whenever no real testimonial was published —
// fabricated social proof on a commercial page. With none published we show the
// "Share your experience" call to action and no cards at all.

const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Stars({ rating }) {
  const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  if (!r) return null;
  return (
    <div className="flex gap-0.5" role="img" aria-label={`${r} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i < r ? "fill-accent text-accent" : "text-muted-foreground/30"}`} />
      ))}
    </div>
  );
}

function TestimonialCard({ t }) {
  const [failed, setFailed] = useState("");
  return (
    <figure className="week-panel fan-story flex h-full flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <Quote aria-hidden size={24} className="text-primary" />
        <Stars rating={t.rating} />
      </div>
      <blockquote className="mt-4 flex-1 whitespace-pre-line text-base leading-7">{t.quote}</blockquote>
      <figcaption className="week-perforation mt-5 flex items-center gap-3 pt-4">
        {t.avatar_url && failed !== t.avatar_url ? (
          <img src={t.avatar_url} loading="lazy" onError={() => setFailed(t.avatar_url)} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-display text-lg text-primary">
            {initials(t.author_name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="font-semibold">{t.author_name}</p>
          {t.author_role && <p className="mt-0.5 text-sm text-muted-foreground">{t.author_role}</p>}
        </div>
      </figcaption>
    </figure>
  );
}

function FanStories({ stories }) {
  const reducedMotion = useReducedMotion();
  const [viewport, carousel] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", duration: reducedMotion ? 0 : 24 });
  const [page, setPage] = useState({ index: 0, count: 1 });
  useEffect(() => {
    if (!carousel) return;
    const update = () => setPage({ index: carousel.selectedScrollSnap(), count: carousel.scrollSnapList().length });
    update();
    const select = () => { selectionChanged(); update(); };
    carousel.on("select", select).on("reInit", update);
    return () => { carousel.off("select", select).off("reInit", update); };
  }, [carousel]);

  const width = stories.length === 1 ? "basis-full" : stories.length === 2
    ? "basis-full sm:basis-1/2" : "basis-full sm:basis-1/2 lg:basis-1/3";

  return (
    <div role="region" aria-label="Supporter stories" aria-roledescription="carousel">
      {page.count > 1 && (
        <div className="mb-4 flex items-center justify-end gap-2">
          <div className="fan-track" aria-hidden="true">
            <div style={{ width: 100 / page.count + "%", transform: "translateX(" + page.index * 100 + "%)" }} />
          </div>
          <span aria-live="polite" className="mr-2 text-sm tabular-nums text-muted-foreground">
            <span className="sr-only">Page </span>{page.index + 1} / {page.count}
          </span>
          <button type="button" className="week-link disabled:opacity-40" aria-label="Previous stories" disabled={page.index === 0} onClick={() => carousel?.scrollPrev()}>
            <ArrowLeft size={17} />
          </button>
          <button type="button" className="week-link disabled:opacity-40" aria-label="Next stories" disabled={page.index + 1 === page.count} onClick={() => carousel?.scrollNext()}>
            <ArrowRight size={17} />
          </button>
        </div>
      )}
      <div className="overflow-hidden" ref={viewport}>
        <div className="-ml-4 flex touch-pan-y">
          {stories.map((story, index) => (
            <div key={story.id || index} className={"min-w-0 shrink-0 pl-4 " + width}>
              <TestimonialCard t={story} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TestimonialsSection({ settings = {} }) {
  const { data: testimonials = [] } = useQuery({
    queryKey: ["testimonials"],
    queryFn: () => base44.entities.Testimonial.list("sort_order", 200),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });

  const emptyDraft = { author_name: "", author_role: "", quote: "", rating: 5 };
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [submitted, setSubmitted] = useState(false);

  const submitMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke("submitTestimonial", data),
    onSuccess: () => { successImpact(); setSubmitted(true); setDraft(emptyDraft); },
    onError: (err) => { errorImpact(); toast({ title: "Couldn't submit", description: err?.message || "Please try again.", variant: "destructive" }); },
  });

  const submit = (e) => {
    e.preventDefault();
    if (!draft.author_name.trim() || !draft.quote.trim()) return;
    submitMutation.mutate(draft);
  };

  const display = testimonials.filter((t) => t.is_published !== false && t.quote);

  return (
    <section className="rlt-week fan-week">
      <div className="mx-auto max-w-7xl">
        <SectionHeader eyebrow={settings.testimonials_eyebrow || "Testimonials"} title={settings.testimonials_title || "What the fans say"}>
          {settings.testimonials_description || (display.length ? "Stories from the supporters who made the trip." : "Been to Vegas with us? Tell other supporters what you loved.")}
        </SectionHeader>
        {display.length > 0 && <FanStories stories={display} />}

        <div className="mt-6">
          {submitted ? (
            <div role="status" className="flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>Thanks for sharing. Your story will appear here once approved.</span>
            </div>
          ) : !formOpen ? (
            <button type="button" onClick={() => { lightImpact(); setFormOpen(true); }} className="week-link gold">
              <PenLine size={17} /> Share your experience
            </button>
          ) : (
            <form onSubmit={submit} className="journey-fields week-panel mx-auto grid max-w-2xl gap-5 p-5 sm:p-7">
              <div>
                <h3 className="font-display text-2xl uppercase">Share your experience</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Your name, team or location and feedback will be public after review.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="story-name">Your name</label>
                  <Input autoFocus id="story-name" autoComplete="name" required maxLength={80} value={draft.author_name} onChange={(e) => setDraft({ ...draft, author_name: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="story-team">Team or location (optional)</label>
                  <Input id="story-team" maxLength={120} value={draft.author_role} onChange={(e) => setDraft({ ...draft, author_role: e.target.value })} />
                </div>
              </div>
              <div>
                <label htmlFor="story-review">Your story</label>
                <Textarea id="story-review" required maxLength={1000} placeholder="What would you tell someone making their first trip?" value={draft.quote} onChange={(e) => setDraft({ ...draft, quote: e.target.value })} className="min-h-28" />
                <p className="mt-1 text-right text-xs text-muted-foreground">{draft.quote.length} / 1000</p>
              </div>
              <fieldset className="min-w-0">
                <legend>Rating · {draft.rating} out of 5</legend>
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} onClick={() => { if (draft.rating !== n) selectionChanged(); setDraft({ ...draft, rating: n }); }} aria-pressed={draft.rating === n} aria-label={n === 1 ? "1 star" : n + " stars"} className="flex min-h-11 w-11 items-center justify-center">
                      <Star size={24} className={n <= draft.rating ? "fill-accent text-accent" : "text-muted-foreground hover:text-accent"} />
                    </button>
                  ))}
                </div>
              </fieldset>
              {!appParams.hasBase44Config && <p role="alert" className="text-sm text-accent">Submissions are temporarily unavailable. Please try again later.</p>}
              <div className="week-perforation flex flex-wrap justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" disabled={submitMutation.isPending} onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!appParams.hasBase44Config || !draft.author_name.trim() || !draft.quote.trim() || submitMutation.isPending}>
                  <Send size={16} /> {submitMutation.isPending ? "Sending…" : "Submit for review"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
