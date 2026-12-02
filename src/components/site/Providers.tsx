"use client";

import { LazyMotion, MotionConfig, domAnimation } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";

/**
 * Motion settings for the whole public site:
 * - reducedMotion="user": the OS "reduce motion" setting turns transform animation off.
 * - Lenis smooth scroll runs on desktop only (mouse/trackpad, wide screens) and never
 *   when the visitor prefers reduced motion. Touch devices keep native scrolling.
 */
export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    const desktop = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    let raf = 0;

    const loop = (time: number) => {
      lenis?.raf(time);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (lenis || !desktop.matches || reduced.matches) return;
      lenis = new Lenis({ lerp: 0.1, anchors: true });
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      lenis?.destroy();
      lenis = null;
    };
    const sync = () => {
      stop();
      start();
    };

    start();
    desktop.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    return () => {
      desktop.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>{children}</LazyMotion>
    </MotionConfig>
  );
}
