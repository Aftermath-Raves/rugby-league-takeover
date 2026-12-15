import React, { useRef, useEffect, useState } from "react";
import { useInView, useMotionValue, useTransform, useReducedMotion, animate } from "framer-motion";
import { ArrowUpRight, Images } from "lucide-react";
import { lightImpact } from "@/lib/native/haptics";
import { Link } from "react-router-dom";
import { hideBrokenImage } from "@/lib/img-fallback";
import "./vegas-week.css";
import SectionHeader from "./SectionHeader";
import { parseAboutStats } from "@/lib/about-stats";

/* ─── Animated counter hook ─────────────────────────────────── */
function useAnimatedCounter(target, isInView, duration = 2) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => Math.round(v));
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    const controls = animate(count, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
    });
    const unsubscribe = rounded.on("change", (v) => setDisplay(v));
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [isInView, target, count, rounded, duration]);

  return display;
}

function StatCard({ stat, isInView }) {
  const reduce = useReducedMotion();
  const count = useAnimatedCounter(stat.value, isInView && !reduce, 1.15);
  const Icon = stat.icon;

  return (
    <div className="flex min-w-0 flex-col-reverse items-center justify-center gap-2 px-2 py-4 text-center sm:px-4 sm:py-6">
      <dt className="flex min-w-0 max-w-full flex-col items-center gap-2 text-xs font-semibold text-muted-foreground sm:flex-row sm:text-sm">
        <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{stat.label}</span>
      </dt>
      <dd className={"font-display leading-tight tabular-nums tracking-tight text-accent " +
        (stat.value >= 1000000 ? "text-[clamp(1.5rem,4vw,3.25rem)]" : "text-[clamp(1.5rem,5vw,3.5rem)]")}>
        <span aria-hidden="true">{(reduce ? stat.value : count).toLocaleString()}{stat.suffix}</span>
        <span className="sr-only">{stat.value.toLocaleString()}{stat.suffix}</span>
      </dd>
    </div>
  );
}

export default function AboutSection({ settings = {} }) {
  const statsRef = useRef(null);
  const statsInView = useInView(statsRef, { amount: 0.25, once: true });
  const stats = parseAboutStats(settings.about_stats);
  const wideStats = stats.some((stat) => stat.value >= 100000 || stat.label.length > 16);

  return (
    <section className="rlt-week supporter-week">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-stretch gap-7 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0 self-center lg:py-7">
            <SectionHeader eyebrow={settings.about_eyebrow || "About us"} title={settings.about_title || "Built by fans, for fans"}>
              {settings.about_description ||
                "Rugby League Takeover brings supporter groups together for a week of footy in Las Vegas."}
            </SectionHeader>
            <div className="grid gap-4 border-l-2 border-primary/70 pl-5 leading-7 text-muted-foreground">
              <p className="whitespace-pre-line">
                {settings.about_body ||
                  "From the first meetup to the final whistle, you’ll find other fans to explore the Strip with and a crowd to cheer your team on."}
              </p>
              <p className="whitespace-pre-line font-semibold text-foreground">
                {settings.about_highlight || "Bring your colours. We’ll bring the noise."}
              </p>
            </div>
          </div>
          <Link to="/gallery" onClick={lightImpact} className="week-panel supporter-gallery group relative flex min-h-72 flex-col justify-end overflow-hidden p-6 sm:min-h-96 sm:p-8">
            <img
              src={settings.about_image_url || "https://images.unsplash.com/photo-1569959220744-ff553533f492?auto=format&fit=crop&w=1400&q=80"}
              alt=""
              loading="lazy"
              onError={hideBrokenImage}
              className="week-photo"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-background via-background/45 to-transparent" />
            <p className="relative max-w-lg font-display text-3xl uppercase leading-tight text-foreground sm:text-5xl">
              {settings.about_image_caption || "Las Vegas will hear us."}
            </p>
            <span className="relative mt-5 flex items-center gap-2 text-sm font-semibold text-accent">
              <Images size={17} /> Explore the gallery <ArrowUpRight size={16} />
            </span>
          </Link>
        </div>
        <dl
          ref={statsRef}
          className={"week-panel supporter-figures mt-6 grid divide-border " + (wideStats ? "grid-cols-1 divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0" : "grid-cols-3 divide-x")}
        >
          {stats.map((stat) => <StatCard key={stat.key} stat={stat} isInView={statsInView} />)}
        </dl>
      </div>
    </section>
  );
}
