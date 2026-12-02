import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

export const btnPrimary =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-saffron px-6 font-bold text-ink transition-colors hover:bg-[#f2b134]";
export const btnPlum =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-plum px-6 font-bold text-white transition-colors hover:bg-deep";
export const btnOutline =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 border-plum px-6 font-bold text-plum transition-colors hover:bg-plum hover:text-white";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 ${className}`}>{children}</div>;
}

export function Section({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`py-16 sm:py-20 ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, intro, align = "left" }: { eyebrow?: string; title: string; intro?: string; align?: "left" | "center" }) {
  return (
    <Reveal className={`mb-10 max-w-2xl ${align === "center" ? "mx-auto text-center" : ""}`}>
      {eyebrow && <p className="mb-2 text-sm font-bold uppercase tracking-[0.14em] text-redonion">{eyebrow}</p>}
      <h2 className="text-3xl leading-tight text-plum sm:text-4xl">{title}</h2>
      {intro && <p className="mt-3 text-lg text-dusk">{intro}</p>}
    </Reveal>
  );
}

/** Page title band used by all inner pages. */
export function PageHeader({ title, intro, crumbs }: { title: string; intro?: string; crumbs: { label: string; href?: string }[] }) {
  return (
    <div className="border-b border-hairline bg-skin/60">
      <Container className="py-10 sm:py-14">
        <Breadcrumbs crumbs={crumbs} />
        <h1 className="mt-3 text-4xl leading-tight text-plum sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg text-dusk">{intro}</p>}
      </Container>
    </div>
  );
}

export function Breadcrumbs({ crumbs }: { crumbs: { label: string; href?: string }[] }) {
  const all = [{ label: "Home", href: "/" }, ...crumbs];
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-dusk">
        {all.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {c.href && i < all.length - 1 ? (
              <Link href={c.href} className="font-medium text-plum underline-offset-4 hover:underline">
                {c.label}
              </Link>
            ) : (
              <span aria-current={i === all.length - 1 ? "page" : undefined}>{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Server-rendered JSON-LD. `<` is escaped so the data cannot close the script tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\u003c") }} />;
}
