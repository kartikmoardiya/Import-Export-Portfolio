import type { Metadata } from "next";
import Link from "next/link";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { PageHeader, Section, btnPrimary } from "@/components/site/ui";
import { WHY_POINTS } from "@/lib/content";

export const metadata: Metadata = {
  title: "Why Choose Us",
  description: "Why buyers choose Jay Dwarkesh for dehydrated onion and garlic: consistent grades, export packing and clear communication.",
  alternates: { canonical: "/why-choose-us" },
  openGraph: { title: "Why Choose Us | Jay Dwarkesh", url: "/why-choose-us" },
};

export default function WhyChooseUsPage() {
  return (
    <>
      <PageHeader
        title="Why choose Jay Dwarkesh"
        intro="What you can expect when you buy dehydrated onion and garlic from us."
        crumbs={[{ label: "Why Choose Us" }]}
      />
      <Section>
        <RevealGroup className="grid gap-6 md:grid-cols-2">
          {WHY_POINTS.map((point, i) => (
            <RevealItem key={point.title}>
              <div className="flex h-full gap-5 rounded-[20px] border border-hairline bg-paper p-6">
                <span className="tabular grid size-12 shrink-0 place-items-center rounded-full bg-plum font-display text-xl font-semibold text-white">{i + 1}</span>
                <div>
                  <h2 className="text-2xl text-plum">{point.title}</h2>
                  <p className="mt-2 text-dusk">{point.text}</p>
                </div>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
        <Reveal className="mt-12 text-center">
          <p className="mb-5 text-lg text-dusk">Ready to talk about your requirement?</p>
          <Link href="/contact" className={btnPrimary}>
            Get a quote
          </Link>
        </Reveal>
      </Section>
    </>
  );
}
