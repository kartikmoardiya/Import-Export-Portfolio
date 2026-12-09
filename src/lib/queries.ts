import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { dbConnect } from "@/lib/db";
import { Category, Enquiry, Product } from "@/models";
import { getSettingsValues } from "@/lib/catalog";
import { publicValue } from "@/lib/placeholder";
import type { Moq } from "@/lib/product-fields";
import type { SettingsValues } from "@/lib/settings-fields";
import type { VoiceCatalog } from "@/lib/voice/public";

export type CategoryTreeItem = {
  id: string;
  name: string;
  slug: string;
  description: string;
  children: { id: string; name: string; slug: string }[];
};

/** Active top-level categories with their active sub-categories, in sort order. */
export async function getActiveCategoryTree(): Promise<CategoryTreeItem[]> {
  await dbConnect();
  const categories = await Category.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .select("name slug description parent")
    .lean();

  const roots = categories.filter((c) => !c.parent);
  return roots.map((root) => ({
    id: root._id.toString(),
    name: root.name,
    slug: root.slug,
    description: root.description ?? "",
    children: categories
      .filter((c) => c.parent?.toString() === root._id.toString())
      .map((c) => ({ id: c._id.toString(), name: c.name, slug: c.slug })),
  }));
}

export async function getDashboardCounts() {
  await dbConnect();
  const [categories, products, newEnquiries] = await Promise.all([
    Category.countDocuments(),
    Product.countDocuments(),
    Enquiry.countDocuments({ status: "new" }),
  ]);
  return { categories, products, newEnquiries };
}

/**
 * Site settings for the PUBLIC site: every value that is empty or still a
 * "TODO-REPLACE" placeholder comes back as "", so callers hide or replace it
 * (e.g. with "Coming soon") and never show a placeholder as real data.
 */
export async function getPublicSiteSettings(): Promise<SettingsValues> {
  const values = await getSettingsValues();
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, publicValue(v)]));
}

// ---------------------------------------------------------------------------
// PUBLIC SITE QUERIES
// Only active items. Each function is cached with `use cache` (Cache Components)
// for an hour and tagged, so the admin actions can refresh the pages at once
// with updateTag (see src/lib/revalidate.ts). Results are plain JSON values.
// ---------------------------------------------------------------------------

export const CATALOG_TAG = "catalog";
export const SETTINGS_TAG = "settings";

export type PublicCategory = {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  parentId: string | null;
  /** Active products directly in this category. */
  productCount: number;
  /** Active products in this category and all its sub-categories. */
  totalProducts: number;
};

export type PublicProduct = {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  shortDescription: string;
  description: string;
  specs: { label: string; value: string }[];
  images: { url: string }[];
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
  moq: Moq | null;
  packSizes: string[];
  packagingType: string;
  updatedAt: string;
};

type LeanProduct = {
  _id: { toString(): string };
  category: { toString(): string };
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  specs?: { label: string; value: string }[];
  images?: { url: string }[];
  isFeatured?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  moq?: Moq | null;
  packSizes?: string[];
  packagingType?: string;
  updatedAt?: Date;
};

/** All visible categories (active, and not hidden by an inactive parent). */
async function loadVisibleCategories(): Promise<PublicCategory[]> {
  await dbConnect();
  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    Product.aggregate<{ _id: unknown; n: number }>([
      { $match: { isActive: true } },
      { $group: { _id: "$category", n: { $sum: 1 } } },
    ]),
  ]);
  const own = new Map(counts.map((c) => [String(c._id), c.n]));
  const activeIds = new Set(categories.map((c) => c._id.toString()));
  const visible = categories.filter((c) => !c.parent || activeIds.has(c.parent.toString()));

  return visible.map((c) => {
    const id = c._id.toString();
    const childTotal = visible
      .filter((k) => k.parent?.toString() === id)
      .reduce((sum, k) => sum + (own.get(k._id.toString()) ?? 0), 0);
    return {
      id,
      name: c.name,
      slug: c.slug,
      description: c.description ?? "",
      imageUrl: c.image?.url ?? null,
      parentId: c.parent ? c.parent.toString() : null,
      productCount: own.get(id) ?? 0,
      totalProducts: (own.get(id) ?? 0) + childTotal,
    };
  });
}

function toPublicProduct(p: LeanProduct, cat: PublicCategory | undefined): PublicProduct {
  return {
    id: p._id.toString(),
    name: p.name,
    slug: p.slug,
    categoryId: p.category.toString(),
    categoryName: cat?.name ?? "",
    categorySlug: cat?.slug ?? "",
    shortDescription: p.shortDescription ?? "",
    description: p.description ?? "",
    specs: (p.specs ?? []).map((s) => ({ label: s.label, value: s.value })),
    images: (p.images ?? []).map((i) => ({ url: i.url })),
    isFeatured: Boolean(p.isFeatured),
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    moq: p.moq ? { value: p.moq.value, unit: p.moq.unit } : null,
    packSizes: [...(p.packSizes ?? [])],
    packagingType: p.packagingType ?? "",
    updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : "",
  };
}

async function loadProducts(filter: Record<string, unknown>, cats: PublicCategory[], limit = 0): Promise<PublicProduct[]> {
  const visibleIds = cats.map((c) => c.id);
  let q = Product.find({ isActive: true, category: { $in: visibleIds }, ...filter }).sort({ sortOrder: 1, name: 1 });
  if (limit) q = q.limit(limit);
  const docs = (await q.lean()) as unknown as LeanProduct[];
  const byId = new Map(cats.map((c) => [c.id, c]));
  return docs.map((d) => toPublicProduct(d, byId.get(d.category.toString())));
}

/** Public contact / company settings. Placeholders and empty values come back as "". */
export async function getSiteSettings(): Promise<SettingsValues> {
  "use cache";
  cacheLife("hours");
  cacheTag(SETTINGS_TAG);
  return getPublicSiteSettings();
}

export async function getVisibleCategories(): Promise<PublicCategory[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return loadVisibleCategories();
}

export async function getFeaturedProducts(limit = 6): Promise<PublicProduct[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const featured = await loadProducts({ isFeatured: true }, cats, limit);
  if (featured.length >= Math.min(limit, 3)) return featured;
  // Nothing (or too little) is marked as featured yet: top up with the first products.
  const seen = new Set(featured.map((p) => p.id));
  const more = await loadProducts({}, cats, limit);
  return [...featured, ...more.filter((p) => !seen.has(p.id))].slice(0, limit);
}

/** Id and name of every visible product, for the enquiry form's product list. */
export async function getProductOptions(): Promise<{ id: string; name: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const products = await loadProducts({}, cats);
  return products.map((p) => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Every visible product, grouped by its category (for the /products page). */
export async function getProductsByCategory(): Promise<{ category: PublicCategory; products: PublicProduct[] }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const products = await loadProducts({}, cats);
  return cats
    .map((category) => ({ category, products: products.filter((p) => p.categoryId === category.id) }))
    .filter((g) => g.products.length > 0);
}

export type CategoryPageData = {
  category: PublicCategory;
  parent: PublicCategory | null;
  /** Products directly in this category. */
  products: PublicProduct[];
  /** Sub-categories with their products (shown as sections). */
  sections: { category: PublicCategory; products: PublicProduct[] }[];
};

export async function getCategoryPage(slug: string): Promise<CategoryPageData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const category = cats.find((c) => c.slug === slug);
  if (!category) return null;
  const parent = category.parentId ? (cats.find((c) => c.id === category.parentId) ?? null) : null;
  const children = cats.filter((c) => c.parentId === category.id);
  const products = await loadProducts({ category: { $in: [category.id, ...children.map((c) => c.id)] } }, cats);
  return {
    category,
    parent,
    products: products.filter((p) => p.categoryId === category.id),
    sections: children
      .map((child) => ({ category: child, products: products.filter((p) => p.categoryId === child.id) }))
      .filter((s) => s.products.length > 0),
  };
}

export type ProductPageData = {
  product: PublicProduct;
  category: PublicCategory;
  parent: PublicCategory | null;
  related: PublicProduct[];
};

export async function getProductPage(categorySlug: string, productSlug: string): Promise<ProductPageData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const category = cats.find((c) => c.slug === categorySlug);
  if (!category) return null;
  const [product] = await loadProducts({ slug: productSlug, category: category.id }, cats, 1);
  if (!product) return null;
  const related = (await loadProducts({ category: category.id, slug: { $ne: productSlug } }, cats, 4)) ?? [];
  const parent = category.parentId ? (cats.find((c) => c.id === category.parentId) ?? null) : null;
  return { product, category, parent, related };
}

/** Slugs for generateStaticParams and the sitemap. */
export async function getCatalogSlugs(): Promise<{
  categories: { slug: string; updatedAt: string }[];
  products: { slug: string; categorySlug: string; updatedAt: string }[];
}> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const products = await loadProducts({}, cats);
  const catDocs = await Category.find({ _id: { $in: cats.map((c) => c.id) } }).select("slug updatedAt").lean();
  return {
    categories: catDocs.map((c) => ({ slug: c.slug, updatedAt: c.updatedAt ? new Date(c.updatedAt).toISOString() : "" })),
    products: products.map((p) => ({ slug: p.slug, categorySlug: p.categorySlug, updatedAt: p.updatedAt })),
  };
}

export type CompanyFact = { label: string; value: number; suffix?: string } | { label: string; text: string };

/** Facts for the home page. Only facts with real data are returned (no TODO values). */
export async function getCompanyFacts(): Promise<CompanyFact[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  cacheTag(SETTINGS_TAG);
  const [settings, cats] = await Promise.all([getPublicSiteSettings(), loadVisibleCategories()]);
  const facts: CompanyFact[] = [];

  const year = parseInt(settings.yearEstablished, 10);
  const thisYear = new Date().getFullYear();
  if (year >= 1900 && year <= thisYear) facts.push({ label: "Years of experience", value: Math.max(thisYear - year, 1), suffix: "+" });

  const listCount = (s: string) => s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).length;
  if (settings.markets) facts.push({ label: "Export markets", value: listCount(settings.markets) });
  if (settings.ports) facts.push({ label: "Shipping ports", value: listCount(settings.ports) });

  const productTotal = cats.filter((c) => !c.parentId).reduce((n, c) => n + c.totalProducts, 0);
  if (productTotal > 0) facts.push({ label: "Products", value: productTotal });
  const leafCategories = cats.filter((c) => c.productCount > 0).length;
  if (leafCategories > 0) facts.push({ label: "Product ranges", value: leafCategories });

  if (settings.packingMoq) facts.push({ label: "Packing and MOQ", text: settings.packingMoq });
  if (settings.certificates) facts.push({ label: "Certificates", text: settings.certificates });
  return facts;
}

/** Names and slugs of every visible category and product, for the public voice helper. */
export async function getVoiceCatalog(): Promise<VoiceCatalog> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const cats = await loadVisibleCategories();
  const products = await loadProducts({}, cats);
  return {
    categories: cats.map((c) => ({ name: c.name, slug: c.slug })),
    products: products.filter((p) => p.categorySlug).map((p) => ({ name: p.name, slug: p.slug, categorySlug: p.categorySlug })),
  };
}
