"use client";

import { animate, useInView, useReducedMotion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";

/**
 * Smoothly animates a numeric metric when it enters the viewport.
 * Respects prefers-reduced-motion by rendering the exact target value immediately.
 */
export function AnimatedCounter({
  value,
  duration = 1.1,
  className,
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (!inView || prefersReduced) {
      setDisplayValue(value);
      return;
    }

    const controls = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });

    return () => controls.stop();
  }, [inView, prefersReduced, value, duration]);

  return (
    <span ref={ref} className={className}>
      {displayValue.toLocaleString("en-IN")}
    </span>
  );
}
