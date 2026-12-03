"use client";

import { m, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import Link from "next/link";
import { EASE } from "./Reveal";

// Onion cross-section: concentric rings, outermost first (design proposal section 5).
const RINGS = [
  { r: 186, fill: "#4A2257" },
  { r: 164, fill: "#E58AA8" },
  { r: 146, fill: "#F2E8D5" },
  { r: 128, fill: "#6B3A7A" },
  { r: 108, fill: "#E58AA8" },
  { r: 90, fill: "#FBF7EF" },
  { r: 70, fill: "#8A5A99" },
  { r: 50, fill: "#F2E8D5" },
  { r: 28, fill: "#E9A21B" },
];

const CHIPS = [
  { label: "Flakes", className: "left-0 top-[12%]", delay: 0 },
  { label: "Granules", className: "right-0 top-[22%]", delay: 0.8 },
  { label: "Powder", className: "left-[4%] bottom-[14%]", delay: 1.6 },
  { label: "Garlic", className: "right-[2%] bottom-[8%]", delay: 2.4 },
];

function Ring({ index, r, fill, drift, reduce }: { index: number; r: number; fill: string; drift: MotionValue<number>; reduce: boolean }) {
  // Rings drift apart a little while the first screen scrolls away (outer rings move more).
  const scale = useTransform(drift, (d) => 1 + d * (RINGS.length - index) * 0.012);
  return (
    <m.g style={{ scale: reduce ? 1 : scale, transformOrigin: "200px 200px", transformBox: "view-box" }}>
      <m.circle
        cx={200}
        cy={200}
        r={r}
        fill={fill}
        stroke="#2F1239"
        strokeOpacity={0.12}
        strokeWidth={1.5}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.1 + index * 0.08, ease: EASE }}
        style={{ transformOrigin: "200px 200px", transformBox: "view-box" }}
      />
    </m.g>
  );
}

export function HeroRings() {
  const reduce = useReducedMotion() ?? false;
  const { scrollY } = useScroll();
  const drift = useTransform(scrollY, [0, 500], [0, 1]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[26rem] lg:max-w-[32rem]">
      <svg viewBox="0 0 400 400" role="img" aria-label="Cross-section of an onion made of layered rings" className="h-full w-full">
        {RINGS.map((ring, i) => (
          <Ring key={ring.r} index={i} r={ring.r} fill={ring.fill} drift={drift} reduce={reduce} />
        ))}
      </svg>
      {CHIPS.map((chip) => (
        <m.div
          key={chip.label}
          className={`absolute ${chip.className}`}
          animate={reduce ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: chip.delay }}
        >
          <Link
            href="/products"
            className="block rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-sm font-semibold text-plum shadow-[0_6px_18px_-8px_rgba(74,34,87,0.45)] transition-colors hover:bg-skin"
          >
            {chip.label}
          </Link>
        </m.div>
      ))}
    </div>
  );
}
