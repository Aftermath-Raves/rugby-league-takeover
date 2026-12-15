import React from "react";
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "framer-motion";

/**
 * Neon scroll progress bar pinned to the very top of the viewport.
 * Uses motion values (no React re-renders) + a spring for a fluid native feel,
 * and animates only `transform` so it's fully GPU-composited.
 */
export default function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const reduced = useReducedMotion();
  const spring = useSpring(scrollYProgress, { stiffness: 180, damping: 30, restDelta: 0.001 });

  const transform = useTransform(reduced ? scrollYProgress : spring, value => `scaleX(${Math.min(1, Math.max(0, value))})`);
  return (
    <motion.div
      aria-hidden="true"
      style={{ transform, transformOrigin: "0% 50%" }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[201] h-[2px] bg-gradient-to-r from-primary via-amber-300 to-amber-50 shadow-[0_0_9px_#ffa743]"
    />
  );
}
