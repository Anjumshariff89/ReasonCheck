"use client";

import React from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * Full-bleed cinematic judicial backdrop matching the warm mahogany & gold aesthetic.
 * Applies subtle scroll-linked parallax and depth scrims while respecting prefers-reduced-motion.
 */
export function DashboardBackdrop() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();

  const imgScale = useTransform(scrollYProgress, [0, 1], [1, prefersReduced ? 1 : 1.08]);
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", prefersReduced ? "0%" : "-6%"]);
  const scrimOpacity = useTransform(scrollYProgress, [0, 0.45, 1], [0.58, 0.80, 0.88]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#14100C]"
    >
      {/* Full-bleed Photorealistic Judicial Scene */}
      <motion.img
        src="/images/judicial-hero-bg.jpg"
        alt=""
        style={{ scale: imgScale, y: imgY }}
        className="h-[112%] w-full object-cover object-center will-change-transform"
      />

      {/* Dynamic Dark Mahogany Scrim for Crisp Foreground Contrast */}
      <motion.div
        style={{ opacity: scrimOpacity }}
        className="absolute inset-0 bg-[#14100C]"
      />

      {/* Warm Burnished-Gold Radial Glow & Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_22%,rgba(197,155,67,0.16)_0%,rgba(20,16,12,0.35)_55%,rgba(12,9,7,0.88)_100%)]" />

      {/* Subtle Architectural Frame Lines */}
      <div className="absolute inset-x-6 top-20 bottom-6 hidden rounded-3xl border border-[#C59B43]/15 lg:block" />
    </div>
  );
}
