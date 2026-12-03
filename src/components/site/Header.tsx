"use client";

import { m, useMotionValueEvent, useScroll } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "./BrandMark";
import { QuoteButton } from "./enquiry/EnquiryButtons";
import { EASE } from "./Reveal";

export type NavGroup = { name: string; slug: string; children: { name: string; slug: string }[] };

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/why-choose-us", label: "Why Choose Us" },
  { href: "/contact", label: "Contact" },
];

/**
 * Sticky header that "shrinks" after 40 px of scroll. Only transform and opacity change:
 * the background layer is squeezed with scaleY and the content moves up and scales down.
 */
export function Header({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt === pathname; // closes by itself when the route changes
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 40));

  const current = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const linkClass = (href: string) =>
    `rounded-full px-3.5 py-2 text-[0.95rem] font-semibold transition-colors hover:bg-skin ${current(href) ? "text-plum underline decoration-saffron decoration-2 underline-offset-8" : "text-ink"}`;

  return (
    <header className="pointer-events-none sticky top-0 z-50 h-20">
      <div
        aria-hidden
        className={`absolute inset-0 origin-top border-b border-hairline bg-cream/95 transition-transform duration-300 ${scrolled ? "scale-y-[0.8] shadow-[0_8px_24px_-14px_rgba(47,18,57,0.5)]" : "scale-y-100"}`}
      />
      <div
        className={`pointer-events-auto relative mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 transition-transform duration-300 ${scrolled ? "-translate-y-2" : ""}`}
      >
        <Link href="/" className="flex items-center gap-2.5" aria-label="Jay Dwarkesh, home">
          <BrandMark className={`size-9 transition-transform duration-300 ${scrolled ? "scale-90" : ""}`} />
          <span className="font-display text-[1.45rem] font-semibold leading-none tracking-tight text-plum">Jay Dwarkesh</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <Link href="/" className={linkClass("/")}>
            Home
          </Link>
          <div className="group relative">
            <Link href="/products" className={`${linkClass("/products")} inline-flex items-center gap-1`}>
              Products
              <svg viewBox="0 0 12 12" className="size-3 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" aria-hidden>
                <path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <div className="invisible absolute left-1/2 top-full w-[34rem] -translate-x-1/2 translate-y-2 pt-3 opacity-0 transition duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
              <div className="grid gap-6 rounded-2xl border border-hairline bg-paper p-6 shadow-[0_24px_48px_-24px_rgba(47,18,57,0.5)]">
                {groups.length === 0 && <p className="text-sm text-dusk">Products coming soon.</p>}
                {groups.map((g) => (
                  <div key={g.slug}>
                    <Link href={`/products/${g.slug}`} className="font-display text-lg font-semibold text-plum hover:underline">
                      {g.name}
                    </Link>
                    <ul className="mt-2 grid grid-cols-2 gap-x-4">
                      {g.children.map((c) => (
                        <li key={c.slug}>
                          <Link href={`/products/${c.slug}`} className="block rounded-lg px-2 py-1.5 text-sm font-medium text-ink hover:bg-skin">
                            {c.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <Link href="/products" className="text-sm font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4">
                  View all products
                </Link>
              </div>
            </div>
          </div>
          {LINKS.slice(1).map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <QuoteButton className="hidden rounded-full bg-saffron px-5 py-2.5 text-[0.95rem] font-bold text-ink transition-colors hover:bg-[#f2b134] sm:inline-flex">
            Get a quote
          </QuoteButton>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full text-plum hover:bg-skin lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setOpenAt(menuOpen ? null : pathname)}
          >
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
              {menuOpen ? (
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <m.nav
          id="mobile-menu"
          aria-label="Mobile"
          className="pointer-events-auto absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-hairline bg-cream px-5 pb-6 pt-2 shadow-xl lg:hidden"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
        >
          <ul className="divide-y divide-hairline">
            <li>
              <Link href="/" className="block py-3.5 font-semibold text-ink">
                Home
              </Link>
            </li>
            <li className="py-3.5">
              <Link href="/products" className="block font-semibold text-ink">
                Products
              </Link>
              <ul className="mt-2 grid grid-cols-2 gap-x-3 border-l-2 border-saffron pl-3">
                {groups.flatMap((g) => g.children).map((c) => (
                  <li key={c.slug}>
                    <Link href={`/products/${c.slug}`} className="block py-2 text-sm text-dusk">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
            {LINKS.slice(1).map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block py-3.5 font-semibold text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div onClick={() => setOpenAt(null)}>
            <QuoteButton className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-saffron font-bold text-ink">
              Get a quote
            </QuoteButton>
          </div>
        </m.nav>
      )}
    </header>
  );
}
