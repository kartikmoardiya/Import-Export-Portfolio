import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/site/Cards";
import { ProductPageEnquiry, QuoteButton, WhatsAppLink } from "@/components/site/enquiry/EnquiryButtons";
import { InlineEnquiry } from "@/components/site/enquiry/InlineEnquiry";
import { Gallery } from "@/components/site/Gallery";
import { OrderInfo } from "@/components/site/OrderInfo";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { ProductPageSkeleton } from "@/components/site/Skeletons";
import { Breadcrumbs, Container, JsonLd, Section, btnOutline, btnPlum } from "@/components/site/ui";
import { getCatalogSlugs, getProductPage, getSiteSettings } from "@/lib/queries";
import { productDescription, productMetadata } from "@/lib/seo";
import { SITE_NAME, siteUrl, whatsappDigits } from "@/lib/site";

// Unknown URLs wait for the full (cached) render so that a missing product answers with a real 404 status.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const { products } = await getCatalogSlugs();
  return products.map((p) => ({ category: p.categorySlug, product: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[category]/[product]">): Promise<Metadata> {
  const { category, product } = await params;
  const data = await getProductPage(category, product);
  if (!data) return { title: "Product not found" };
  return productMetadata(data.product);
}

// The page itself does not read the URL. The product is resolved inside <Suspense>, so the shared
// App Shell (site header, footer, skeleton) is the same for every product link and navigation is instant.
export default function ProductPage({ params }: PageProps<"/products/[category]/[product]">) {
  return (
    <Suspense fallback={<ProductPageSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: Pick<PageProps<"/products/[category]/[product]">, "params">) {
  const { category: categorySlug, product: productSlug } = await params;
  const [data, settings] = await Promise.all([getProductPage(categorySlug, productSlug), getSiteSettings()]);
  if (!data) notFound();
  const { product, category, parent, related } = data;

  const option = { id: product.id, name: product.name };
  const paragraphs = product.description.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean);
  const url = `${siteUrl()}/products/${category.slug}/${product.slug}`;

  // Product structured data. Deliberately no "offers": prices are given on request.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: productDescription(product),
    url,
    category: category.name,
    brand: { "@type": "Brand", name: SITE_NAME },
    ...(product.images.length > 0 && { image: product.images.map((i) => i.url) }),
    ...(product.specs.length > 0 && {
      additionalProperty: product.specs.map((s) => ({ "@type": "PropertyValue", name: s.label, value: s.value })),
    }),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="border-b border-hairline bg-skin/60">
        <Container className="py-5">
          <Breadcrumbs
            crumbs={[
              { label: "Products", href: "/products" },
              ...(parent ? [{ label: parent.name, href: `/products/${parent.slug}` }] : []),
              { label: category.name, href: `/products/${category.slug}` },
              { label: product.name },
            ]}
          />
        </Container>
      </div>

      <Section className="!pb-10">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <Gallery images={product.images} name={product.name} tintSlug={category.slug} />
          </div>
          <div>
            <Link href={`/products/${category.slug}`} className="text-sm font-bold uppercase tracking-[0.14em] text-redonion hover:underline">
              {category.name}
            </Link>
            <h1 className="mt-2 text-3xl leading-tight text-plum sm:text-4xl">{product.name}</h1>
            <OrderInfo moq={product.moq} packSizes={product.packSizes} packagingType={product.packagingType} />
            <div className="mt-5 flex flex-wrap gap-3">
              <QuoteButton className={btnPlum}>Request price</QuoteButton>
              {whatsappDigits(settings.whatsapp) && (
                <WhatsAppLink number={settings.whatsapp} product={option} className={btnOutline}>
                  WhatsApp us
                </WhatsAppLink>
              )}
            </div>
            <p className="mt-4 text-sm font-semibold text-ink">Price on request. Tell us the quantity and destination port and we will quote.</p>
            {product.shortDescription && <p className="mt-4 text-lg text-dusk">{product.shortDescription}</p>}

            {product.specs.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-3 text-2xl text-plum">Specifications</h2>
                <div className="overflow-hidden rounded-2xl border border-hairline bg-paper">
                  <table className="w-full text-left text-[0.95rem]">
                    <caption className="sr-only">Specifications of {product.name}</caption>
                    <tbody>
                      {product.specs.map((s, i) => (
                        <tr key={`${s.label}-${i}`} className={i % 2 === 0 ? "bg-skin/70" : "bg-paper"}>
                          <th scope="row" className="w-2/5 px-4 py-3 align-top font-bold text-plum">
                            {s.label}
                          </th>
                          <td className="tabular px-4 py-3 text-ink">{s.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </Section>

      {paragraphs.length > 0 && (
        <Section className="!pt-4">
          <Reveal className="max-w-3xl">
            <h2 className="mb-4 text-2xl text-plum">About this product</h2>
            <div className="space-y-4 text-lg leading-relaxed text-ink/90">
              {paragraphs.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
            </div>
          </Reveal>
        </Section>
      )}

      <Section id="enquiry" className="!pt-4">
        <div className="mx-auto max-w-3xl">
          <InlineEnquiry key={product.id} product={option} title={`Request price: ${product.name}`} />
        </div>
      </Section>
      <ProductPageEnquiry product={option} />

      {related.length > 0 && (
        <Section className="bg-skin/50">
          <Reveal className="mb-8">
            <h2 className="text-3xl text-plum">More from {category.name}</h2>
          </Reveal>
          <RevealGroup className="grid grid-cols-1 gap-6 min-[520px]:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <RevealItem key={p.id}>
                <ProductCard product={p} />
              </RevealItem>
            ))}
          </RevealGroup>
        </Section>
      )}
    </>
  );
}
