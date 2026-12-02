import type { Metadata } from "next";
import Link from "next/link";
import { Counter } from "@/components/site/Counter";
import { CategoryCard, ProductCard } from "@/components/site/Cards";
import { HeroRings } from "@/components/site/HeroRings";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { Container, JsonLd, Section, SectionHeading, btnOutline, btnPrimary } from "@/components/site/ui";
import { WHY_POINTS } from "@/lib/content";
import { getCompanyFacts, getFeaturedProducts, getSiteSettings, getVisibleCategories } from "@/lib/queries";
import { SITE_NAME, SITE_TAGLINE, siteUrl, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: "Jay Dwarkesh | Dehydrated Onion & Garlic Exporter, Surat, India",
    description: "Dehydrated white, red and pink onion, toasted and fried onion and garlic, packed for export from Surat, India.",
    url: "/",
  },
};

export default async function HomePage() {
  const [settings, cats, featured, facts] = await Promise.all([
    getSiteSettings(),
    getVisibleCategories(),
    getFeaturedProducts(6),
    getCompanyFacts(),
  ]);

  // Show the ranges that hold products (or a top-level category without sub-categories).
  const tiles = cats.filter((c) => c.productCount > 0 || (!c.parentId && !cats.some((k) => k.parentId === c.id)));

  const heading = settings.bannerHeading || SITE_TAGLINE;
  const intro =
    settings.bannerText ||
    "White, red and pink onion, toasted and fried onion and garlic, in flakes, granules, minced and powder. Tell us what you need and we will send specifications and a price.";

  const sameAs = ["facebook", "instagram", "linkedin", "youtube", "twitter"].map((k) => settings[k]).filter(Boolean);
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: siteUrl(),
    ...(settings.legalName && { legalName: settings.legalName }),
    ...(settings.email && { email: settings.email }),
    ...(settings.phone && { telephone: settings.phone }),
    ...(settings.address && { address: { "@type": "PostalAddress", streetAddress: settings.address, addressCountry: "IN" } }),
    ...(sameAs.length > 0 && { sameAs }),
  };

  return (
    <>
      <JsonLd data={organization} />

      <section className="relative overflow-hidden">
        <Container className="grid items-center gap-8 py-10 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:py-20">
          <div className="order-2 lg:order-1">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-redonion">Exporter from Surat, Gujarat</p>
            <h1 className="text-[2.5rem] leading-[1.08] text-plum sm:text-6xl">{heading}</h1>
            <p className="mt-5 max-w-xl text-lg text-dusk">{intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/contact" className={btnPrimary}>
                Send enquiry
              </Link>
              <Link href="/products" className={btnOutline}>
                View products
              </Link>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <HeroRings />
          </div>
        </Container>
      </section>

      {tiles.length > 0 && (
        <Section className="bg-skin/50">
          <SectionHeading eyebrow="Our range" title="Choose your product range" intro="Every range comes in several cut sizes and mesh sizes." />
          <RevealGroup className="grid grid-cols-1 gap-5 min-[520px]:grid-cols-2 lg:grid-cols-3">
            {tiles.map((c) => (
              <RevealItem key={c.id}>
                <CategoryCard category={c} />
              </RevealItem>
            ))}
          </RevealGroup>
        </Section>
      )}

      {featured.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Featured" title="Popular products" intro="Request a price and we will reply with specifications, packing and shipping options." />
          <RevealGroup className="grid grid-cols-1 gap-6 min-[520px]:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <RevealItem key={p.id}>
                <ProductCard product={p} />
              </RevealItem>
            ))}
          </RevealGroup>
          <Reveal className="mt-10 text-center">
            <Link href="/products" className={btnOutline}>
              See all products
            </Link>
          </Reveal>
        </Section>
      )}

      <Section className="bg-skin/50">
        <SectionHeading eyebrow="Why choose us" title="Built around what buyers ask for" />
        <RevealGroup className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_POINTS.slice(0, 6).map((point, i) => (
            <RevealItem key={point.title}>
              <div className="h-full rounded-[20px] border border-hairline bg-paper p-6">
                <span className="tabular grid size-10 place-items-center rounded-full bg-plum font-display text-lg font-semibold text-white">{i + 1}</span>
                <h3 className="mt-4 text-xl text-plum">{point.title}</h3>
                <p className="mt-2 text-dusk">{point.text}</p>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
        <Reveal className="mt-8">
          <Link href="/why-choose-us" className="font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4">
            Read more about working with us
          </Link>
        </Reveal>
      </Section>

      {facts.length > 0 && (
        <section className="bg-deep text-white" aria-label="Company facts">
          <Container className="py-14">
            <RevealGroup as="ul" className="flex flex-wrap justify-center gap-x-14 gap-y-10">
              {facts.map((f) => (
                <RevealItem as="li" key={f.label} className="min-w-32 max-w-56 text-center">
                  {"value" in f ? (
                    <p className="font-display text-5xl font-semibold text-saffron">
                      <Counter value={f.value} suffix={f.suffix} />
                    </p>
                  ) : (
                    <p className="font-display text-xl font-semibold text-saffron">{f.text}</p>
                  )}
                  <p className="mt-2 text-sm font-semibold uppercase tracking-wider text-[#e6dcea]">{f.label}</p>
                </RevealItem>
              ))}
            </RevealGroup>
          </Container>
        </section>
      )}

      <Section>
        <Reveal className="rounded-[28px] bg-plum px-6 py-12 text-center text-white sm:px-12 sm:py-16">
          <h2 className="mx-auto max-w-2xl text-3xl text-white sm:text-4xl">Looking for dehydrated onion or garlic?</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-[#e6dcea]">
            Tell us the product, size and quantity you need. We will reply with specifications, packing options and a price.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/contact" className={btnPrimary}>
              Get a quote
            </Link>
            {whatsappLink(settings.whatsapp) && (
              <a
                href={whatsappLink(settings.whatsapp, "Hello Jay Dwarkesh, I would like a quote.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center rounded-full border-2 border-white px-6 font-bold text-white transition-colors hover:bg-white hover:text-plum"
              >
                Chat on WhatsApp
              </a>
            )}
          </div>
        </Reveal>
      </Section>
    </>
  );
}
