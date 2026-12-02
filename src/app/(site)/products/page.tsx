import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/site/Cards";
import { PageHeader, Section } from "@/components/site/ui";
import { RevealGroup, RevealItem, Reveal } from "@/components/site/Reveal";
import { getProductsByCategory } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Products",
  description: "Dehydrated white, red and pink onion, toasted onion, fried onion and garlic: all product ranges from Jay Dwarkesh, Surat, India.",
  alternates: { canonical: "/products" },
  openGraph: { title: "Products | Jay Dwarkesh", url: "/products" },
};

export default async function ProductsPage() {
  const groups = await getProductsByCategory();
  return (
    <>
      <PageHeader
        title="Our products"
        intro="Dehydrated onion and garlic in many cut sizes and mesh sizes. Choose a range, then request a price."
        crumbs={[{ label: "Products" }]}
      />
      <Section>
        {groups.length === 0 ? (
          <p className="text-lg text-dusk">Our product list is coming soon. Please check back shortly or send us an enquiry.</p>
        ) : (
          <>
            <nav aria-label="Product ranges" className="mb-12 flex flex-wrap gap-2">
              {groups.map(({ category }) => (
                <a
                  key={category.id}
                  href={`#${category.slug}`}
                  className="rounded-full border border-hairline bg-paper px-4 py-2 text-sm font-bold text-plum transition-colors hover:bg-skin"
                >
                  {category.name}
                </a>
              ))}
            </nav>
            <div className="space-y-16">
              {groups.map(({ category, products }) => (
                <div key={category.id} id={category.slug} className="scroll-mt-28">
                  <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3">
                    <h2 className="text-3xl text-plum">{category.name}</h2>
                    <Link href={`/products/${category.slug}`} className="font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4">
                      View all {category.name}
                    </Link>
                  </Reveal>
                  <RevealGroup className="grid grid-cols-1 gap-6 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {products.map((p) => (
                      <RevealItem key={p.id}>
                        <ProductCard product={p} />
                      </RevealItem>
                    ))}
                  </RevealGroup>
                </div>
              ))}
            </div>
          </>
        )}
      </Section>
    </>
  );
}
