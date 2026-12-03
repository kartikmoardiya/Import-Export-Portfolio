import type { Metadata } from "next";
import type { PublicProduct } from "@/lib/queries";
import { SITE_NAME, sizeSpec } from "@/lib/site";

/** Page title: the SEO title from admin, else the name plus its size spec. */
export function productTitle(p: PublicProduct): string {
  if (p.seoTitle) return p.seoTitle;
  const size = sizeSpec(p.specs);
  return size && !p.name.includes(size) ? `${p.name} (${size})` : p.name;
}

export function productDescription(p: PublicProduct): string {
  if (p.seoDescription) return p.seoDescription;
  if (p.shortDescription) return p.shortDescription;
  const size = sizeSpec(p.specs);
  return `${p.name}${size ? `, ${size}` : ""}. Exported from Surat, India by ${SITE_NAME}. Request a price and specifications.`;
}

export function productMetadata(p: PublicProduct): Metadata {
  const title = productTitle(p);
  const description = productDescription(p);
  const url = `/products/${p.categorySlug}/${p.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      ...(p.images[0] && { images: [{ url: p.images[0].url, alt: p.name }] }),
    },
  };
}
