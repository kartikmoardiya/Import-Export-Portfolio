import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { ProductCard } from "@/components/site/Cards";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { CategoryPageSkeleton } from "@/components/site/Skeletons";
import { PageHeader, Section } from "@/components/site/ui";
import { getCatalogSlugs, getCategoryPage } from "@/lib/queries";

// Unknown URLs wait for the full (cached) render so that a missing product answers with a real 404 status.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const { categories } = await getCatalogSlugs();
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[category]">): Promise<Metadata> {
  const { category: slug } = await params;
  const data = await getCategoryPage(slug);
  if (!data) return { title: "Category not found" };
  const { category } = data;
  const title = `${category.name} Exporter`;
  const description =
    category.description || `${category.name} from Jay Dwarkesh, Surat, India. Browse ${category.totalProducts} products and request a price.`;
  return {
    title,
    description,
    alternates: { canonical: `/products/${category.slug}` },
    openGraph: {
      title,
      description,
      url: `/products/${category.slug}`,
      ...(category.imageUrl && { images: [{ url: category.imageUrl, alt: category.name }] }),
    },
  };
}

// The page itself does not read the URL. The category is resolved inside <Suspense>, so the shared
// App Shell (site header, footer, skeleton) is the same for every category link and navigation is instant.
export default function CategoryPage({ params }: PageProps<"/products/[category]">) {
  return (
    <Suspense fallback={<CategoryPageSkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/products/[category]">, "params">) {
  const { category: slug } = await params;
  const data = await getCategoryPage(slug);
  if (!data) notFound();
  const { category, parent, products, sections } = data;

  const crumbs = [
    { label: "Products", href: "/products" },
    ...(parent ? [{ label: parent.name, href: `/products/${parent.slug}` }] : []),
    { label: category.name },
  ];

  return (
    <>
      <PageHeader title={category.name} intro={category.description || undefined} crumbs={crumbs} />
      <Section>
        {products.length === 0 && sections.length === 0 && (
          <p className="text-lg text-dusk">
            Products in this range are coming soon.{" "}
            <Link href="/contact" className="font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4">
              Send us your requirement
            </Link>
            .
          </p>
        )}
        {products.length > 0 && (
          <RevealGroup className="grid grid-cols-1 gap-6 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p, i) => (
              <RevealItem key={p.id}>
                <ProductCard product={p} priority={i < 2} />
              </RevealItem>
            ))}
          </RevealGroup>
        )}
        <div className={`space-y-16 ${products.length > 0 ? "mt-16" : ""}`}>
          {sections.map(({ category: sub, products: subProducts }) => (
            <div key={sub.id}>
              <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-3xl text-plum">{sub.name}</h2>
                <Link href={`/products/${sub.slug}`} className="font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4">
                  View all {sub.name}
                </Link>
              </Reveal>
              <RevealGroup className="grid grid-cols-1 gap-6 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {subProducts.map((p) => (
                  <RevealItem key={p.id}>
                    <ProductCard product={p} />
                  </RevealItem>
                ))}
              </RevealGroup>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
