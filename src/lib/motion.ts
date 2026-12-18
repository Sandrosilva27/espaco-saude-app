import type { Variants, Transition } from "framer-motion";

/**
 * Brand Motion Identity — Espaço Saúde
 * Archetype: Corporate-Premium (Calm, trustworthy, responsive medical UI)
 * Signature easing: MD3 Standard (0.2, 0, 0, 1)
 */
export const EASE_PRIMARY: [number, number, number, number] = [0.2, 0, 0, 1];
export const EASE_EMPHASIZED: [number, number, number, number] = [0.05, 0.7, 0.1, 1];
export const EASE_EXIT: [number, number, number, number] = [0.3, 0, 1, 1];
export const EASE_GENTLE: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const DURATION = {
  micro: 0.12,
  quick: 0.18,
  standard: 0.28,
  modal: 0.36,
  page: 0.45,
} as const;

export const TRANSITION_PRIMARY: Transition = {
  duration: DURATION.standard,
  ease: EASE_PRIMARY,
};

export const TRANSITION_SPRING_PILL: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const cardEntrance: Variants = {
  hidden: {
    opacity: 0,
    y: 16,
    scale: 0.985,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: DURATION.standard,
      ease: EASE_EMPHASIZED,
    },
  },
};

export const fadeSlideUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.42,
      ease: EASE_EMPHASIZED,
    },
  },
};

export const modalBackdrop: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22, ease: EASE_PRIMARY } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: EASE_EXIT } },
};

export const modalPanel: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: DURATION.modal, ease: EASE_EMPHASIZED },
  },
  exit: {
    opacity: 0,
    y: 16,
    scale: 0.97,
    transition: { duration: 0.2, ease: EASE_EXIT },
  },
};

export const errorShake = {
  x: [0, -10, 10, -8, 8, -4, 0],
  transition: { duration: 0.36, ease: "easeInOut" as const },
};

export const pressable = {
  whileHover: { y: -1.5, transition: { duration: DURATION.micro, ease: EASE_PRIMARY } },
  whileTap: { scale: 0.97, transition: { duration: 0.1, ease: EASE_PRIMARY } },
};
