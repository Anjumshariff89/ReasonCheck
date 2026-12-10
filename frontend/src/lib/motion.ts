import type { Transition, Variants } from "framer-motion";

/**
 * Shared ReasonCheck motion presets — smooth judicial pacing that never
 * leaves elements stuck at opacity 0 during fast scrolls or route transitions.
 */
export const EASE_JUDICIAL = [0.22, 1, 0.36, 1] as const;

export const VIEWPORT_ONCE = {
  once: true,
  amount: "some",
} as const;

export const TRANSITION_SMOOTH: Transition = {
  duration: 0.38,
  ease: EASE_JUDICIAL,
};

export const fadeUpVariant: Variants = {
  hidden: { opacity: 0.96, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: TRANSITION_SMOOTH,
  },
};

export const floatingCardVariant: Variants = {
  hidden: { opacity: 0.96, y: 14, scale: 0.99 },
  visible: (index = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.36,
      delay: Math.min(index * 0.04, 0.24),
      ease: EASE_JUDICIAL,
    },
  }),
};

export const staggerContainerVariant: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.05,
    },
  },
};

export const staggerItemVariant: Variants = {
  hidden: { opacity: 0.96, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.34,
      ease: EASE_JUDICIAL,
    },
  },
};
