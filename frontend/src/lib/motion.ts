import type { Transition, Variants } from "framer-motion";

/**
 * Shared ReasonCheck motion presets — smooth judicial pacing with
 * viewport={{ once: true, amount: "some" }} so sections never remain stuck at opacity 0.
 */
export const EASE_JUDICIAL = [0.22, 1, 0.36, 1] as const;

export const VIEWPORT_ONCE = {
  once: true,
  amount: "some",
} as const;

export const TRANSITION_SMOOTH: Transition = {
  duration: 0.45,
  ease: EASE_JUDICIAL,
};

export const fadeUpVariant: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: TRANSITION_SMOOTH,
  },
};

export const floatingCardVariant: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.985 },
  visible: (index = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.42,
      delay: Math.min(index * 0.06, 0.35),
      ease: EASE_JUDICIAL,
    },
  }),
};

export const staggerContainerVariant: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

export const staggerItemVariant: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.38,
      ease: EASE_JUDICIAL,
    },
  },
};
