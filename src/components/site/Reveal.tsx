"use client";

import { m } from "framer-motion";
import type { ReactNode } from "react";

export const EASE = [0.22, 1, 0.36, 1] as const;

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

/** Fade and rise when scrolled into view (once). Transform and opacity only. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <m.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
      variants={{ ...item, show: { ...item.show, transition: { ...item.show.transition, delay } } }}
    >
      {children}
    </m.div>
  );
}

/** Wrap a grid: children marked with <RevealItem> appear one after another (60 ms apart, max 8). */
export function RevealGroup({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "ul" }) {
  const Tag = as === "ul" ? m.ul : m.div;
  return (
    <Tag
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
    >
      {children}
    </Tag>
  );
}

export function RevealItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "li" }) {
  const Tag = as === "li" ? m.li : m.div;
  return (
    <Tag className={className} variants={item}>
      {children}
    </Tag>
  );
}

/** Card wrapper: lifts on hover (mouse only), small press on tap. */
export function Lift({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <m.div className={className} whileHover={{ y: -6 }} whileTap={{ scale: 0.985 }} transition={{ duration: 0.25, ease: EASE }}>
      {children}
    </m.div>
  );
}
