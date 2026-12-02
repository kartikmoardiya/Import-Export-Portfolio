import type { Metadata } from "next";
import Link from "next/link";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { PageHeader, Section, SectionHeading, btnPrimary } from "@/components/site/ui";
import { ABOUT_PARAGRAPHS, PROCESS_STEPS } from "@/lib/content";
import { getSiteSettings } from "@/lib/queries";

export const metadata: Metadata = {
  title: "About Us",
  description: "Jay Dwarkesh is an exporter of dehydrated onion and garlic from Surat, Gujarat, India. Learn how we work.",
  alternates: { canonical: "/about" },
  openGraph: { title: "About Us | Jay Dwarkesh", url: "/about" },
};

export default async function AboutPage() {
  const s = await getSiteSettings();
  const details = [
    ["Established", s.yearEstablished],
    ["Markets served", s.markets],
    ["Shipping ports", s.ports],
    ["Certificates", s.certificates],
    ["Packing and MOQ", s.packingMoq],
  ].filter(([, v]) => v);

  return (
    <>
      <PageHeader title="About Jay Dwarkesh" intro="A Surat-based exporter of dehydrated onion and garlic." crumbs={[{ label: "About" }]} />
      <Section>
        <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <Reveal className="space-y-5 text-lg leading-relaxed text-ink/90">
            {ABOUT_PARAGRAPHS.map((t) => (
              <p key={t}>{t}</p>
            ))}
            <Link href="/contact" className={`${btnPrimary} mt-2`}>
              Talk to us
            </Link>
          </Reveal>
          {details.length > 0 && (
            <Reveal delay={0.1}>
              <dl className="divide-y divide-hairline rounded-[20px] border border-hairline bg-paper">
                {details.map(([label, value]) => (
                  <div key={label} className="px-5 py-4">
                    <dt className="text-sm font-bold uppercase tracking-wider text-redonion">{label}</dt>
                    <dd className="mt-1 whitespace-pre-line text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          )}
        </div>
      </Section>

      <Section className="bg-skin/50">
        <SectionHeading eyebrow="How we work" title="From farm produce to your warehouse" />
        <RevealGroup as="ul" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {PROCESS_STEPS.map((step, i) => (
            <RevealItem as="li" key={step.title}>
              <div className="h-full rounded-[20px] border border-hairline bg-paper p-5">
                <span className="tabular font-display text-3xl font-semibold text-saffron">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 text-xl text-plum">{step.title}</h3>
                <p className="mt-2 text-sm text-dusk">{step.text}</p>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </Section>
    </>
  );
}
