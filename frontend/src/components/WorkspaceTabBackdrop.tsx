"use client";

import { motion, useReducedMotion } from "framer-motion";
import React from "react";

const TAB_BACKGROUNDS: Record<string, { src: string; position: string }> = {
  "/search": { src: "/images/hero-justice-dark.jpg", position: "object-center" },
  "/analysis": { src: "/images/hero-chambers-dark.jpg", position: "object-center" },
  "/explorer": { src: "/images/courthouse-bg.jpg", position: "object-center" },
  "/case": { src: "/images/courthouse-bg.jpg", position: "object-top" },
  "/compare": { src: "/images/dashboard-hero-bg.jpg", position: "object-right" },
  "/resources": { src: "/images/hero-chambers-dark.jpg", position: "object-bottom" },
  "/history": { src: "/images/courthouse-bg.jpg", position: "object-bottom" },
  "/saved": { src: "/images/hero-justice-dark.jpg", position: "object-top" },
  "/reports": { src: "/images/hero-chambers-dark.jpg", position: "object-top" },
};

/**
 * Renders a distinct, legal-themed cinematic background for each workspace tab
 * with very slow, subtle ambient motion and a dark navy / black / gold scrim.
 */
export function WorkspaceTabBackdrop({ route }: { route: string }) {
  const prefersReduced = useReducedMotion();
  const bg = TAB_BACKGROUNDS[route] || {
    src: "/images/hero-justice-dark.jpg",
    position: "object-center",
  };

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#090D16]"
    >
      <motion.img
        key={bg.src}
        src={bg.src}
        alt=""
        initial={{ opacity: 0, scale: 1.01 }}
        animate={
          prefersReduced
            ? { opacity: 0.34, scale: 1 }
            : {
                opacity: 0.34,
                scale: [1, 1.045, 1],
              }
        }
        transition={
          prefersReduced
            ? { duration: 0.4 }
            : {
                opacity: { duration: 0.7 },
                scale: { duration: 28, repeat: Infinity, ease: "easeInOut" },
              }
        }
        className={`h-full w-full object-cover ${bg.position} will-change-transform`}
      />

      {/* Deep Navy / Black Vignette + Subtle Burnished-Gold Radial Glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#090D16]/80 via-[#0B111E]/78 to-[#070A12]/92" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_18%,rgba(197,155,67,0.14)_0%,transparent_60%)]" />
    </div>
  );
}
