import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, CalendarDays, MessageSquare, Plane, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { hideBrokenImage } from "@/lib/img-fallback";
import { scrollToAnchor } from "@/lib/scroll-to-anchor";
import { sizedImage, LOGO_WIDTH } from "@/lib/storage-image";
import { VegasSign, StripHorizon } from "./VegasSign";
import { lightImpact } from "@/lib/native/haptics";
import "./vegas-home.css";

const logoUrl = "/icons/icon-192.png";

function goToSection(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  lightImpact();
  const hash = event.currentTarget.hash;
  scrollToAnchor(hash, hash === "#travel-registration" ? { prescroll: "#travel" } : undefined);
}

function useStadiumLights() {
  const scene = useRef(null);
  useEffect(() => {
    const node = scene.current;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let visible = true;
    let paused = false;
    try { paused = localStorage.getItem("rlt_bg_video_paused") === "1"; } catch { /* optional */ }
    let frame = 0;
    const position = () => {
      frame = 0;
      const distance = Math.max(-node.getBoundingClientRect().top, 0);
      node.style.setProperty("--drift", Math.min(58, distance * .14) + "px");
    };
    const scroll = () => {
      if (visible && !paused && !motionPreference.matches && !frame) frame = requestAnimationFrame(position);
    };
    const point = event => {
      if (!fine.matches || !visible || paused || motionPreference.matches) return;
      const bounds = node.getBoundingClientRect();
      node.style.setProperty("--turn", ((event.clientX - bounds.left) / bounds.width - .5) * 16 + "deg");
      node.style.setProperty("--pitch", (.5 - (event.clientY - bounds.top) / bounds.height) * 10 + "deg");
    };
    const reset = () => {
      node.style.removeProperty("--turn");
      node.style.removeProperty("--pitch");
    };
    const sync = () => {
      const still = motionPreference.matches || paused || !visible;
      node.classList.toggle("lights-still", still);
      if (still) {
        cancelAnimationFrame(frame);
        frame = 0;
        reset();
        node.style.removeProperty("--drift");
      } else scroll();
    };
    const toggle = e => { paused = e.detail; sync(); };
    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }) : null;
    observer?.observe(node);
    motionPreference.addEventListener("change", sync);
    sync();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("rlt-background-paused", toggle);
    node.addEventListener("pointermove", point, { passive: true });
    node.addEventListener("pointerleave", reset);
    return () => {
      observer?.disconnect();
      motionPreference.removeEventListener("change", sync);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("rlt-background-paused", toggle);
      node.removeEventListener("pointermove", point);
      node.removeEventListener("pointerleave", reset);
    };
  }, []);
  return scene;
}

export default function HeroSection({ settings = {}, settingsLoading = false }) {
  const title = settings.hero_title?.trim() || "The annual\nVegas takeover";
  const lines = title.split("\n").map(line => line.trim()).filter(Boolean);
  const logo = sizedImage(settings.site_logo_url, LOGO_WIDTH) || (!settingsLoading ? logoUrl : "");
  const [logoLoaded, setLogoLoaded] = useState(false);
  const scene = useStadiumLights();
  const interestLabel = settings.hero_button_label?.trim();

  return (
    <section ref={scene} id="home" aria-labelledby="takeover-title" className="vegas-hero min-h-dvh">
      <div className="vegas-beams" aria-hidden="true" />
      <StripHorizon />
      <div className="vegas-billboard">
        <div className="vegas-crest">
          <VegasSign />
          {logo && (
            <motion.img
              key={logo}
              src={logo}
              alt="Rugby League Takeover Las Vegas"
              fetchPriority="high"
              decoding="async"
              onError={(event) => {
                if (event.currentTarget.getAttribute("src") !== logoUrl) event.currentTarget.src = logoUrl;
                else hideBrokenImage(event);
              }}
              onLoad={() => setLogoLoaded(true)}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: logoLoaded ? 1 : 0, scale: 1 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          )}
        </div>
        <div className="vegas-headline">
          {settings.hero_eyebrow_visible !== false && (
            <p className="vegas-eyebrow">{settings.hero_eyebrow || "Rugby League • Las Vegas"}</p>
          )}
          <h1 id="takeover-title" className="font-display">
            {lines.map((line, i) => (
              <span key={i} data-copy={line} style={{ "--line-scale": Math.min(i === lines.length - 1 ? 0.2 : 0.111, 1.85 / Math.max(1, line.length)) }}>
                {line}{" "}
              </span>
            ))}
          </h1>
          <p className="vegas-intro">
            {settings.hero_description || "Meet other rugby league fans, find supporter events and plan your week in Las Vegas."}
          </p>
          <div className="vegas-actions">
            <a href="#events" onClick={goToSection}>
              <CalendarDays /> View events <ArrowUpRight className="vegas-arrow" />
            </a>
            <a href="#travel-registration" onClick={goToSection}>
              <Plane /> {interestLabel && interestLabel !== "Enter the site" ? interestLabel : "Travel & event interest"}
            </a>
          </div>
          <div className="vegas-shortcuts">
            <Link to="/store" onClick={lightImpact}><ShoppingBag /> Shop merch</Link>
            <Link to="/forum" onClick={lightImpact}><MessageSquare /> Fan forum</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
