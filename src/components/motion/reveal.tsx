"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { MOTION_EASE } from "@/components/motion/app-motion";

/**
 * Lightweight entrance wrapper for cards and sections. Animates once when the
 * element scrolls into view, using only opacity and a small vertical offset so
 * it never causes layout shift. Transform animations are disabled automatically
 * for users who prefer reduced motion (see AppMotionProvider).
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.28, ease: MOTION_EASE, delay }}
    >
      {children}
    </motion.div>
  );
}
