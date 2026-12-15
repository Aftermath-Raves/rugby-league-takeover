import React from "react";
import { motion, useReducedMotion } from "framer-motion";

export default function AdminIndicator({ group }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      className="admin-indicator"
      layoutId={reduced ? undefined : "admin-" + group}
      initial={false}
      transition={reduced ? { duration: 0 } : {
        type: "spring", stiffness: 490, damping: 38, mass: 0.85,
      }}
    />
  );
}
