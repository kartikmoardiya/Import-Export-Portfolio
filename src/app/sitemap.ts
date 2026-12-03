import type { MetadataRoute } from "next";
import { getCatalogSlugs } from "@/lib/queries";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const { categories, products } = await getCatalogSlugs();
  const at = (iso: string) => (iso ? new Date(iso) : undefined);

  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/products`, changeFrequency: "weekly", priority: 0.9 },
    ...categories.map((c) => ({ url: `${base}/products/${c.slug}`, lastModified: at(c.updatedAt), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: `${base}/products/${p.categorySlug}/${p.slug}`,
      lastModified: at(p.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${base}/about`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/why-choose-us`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.5 },
  ];
}
