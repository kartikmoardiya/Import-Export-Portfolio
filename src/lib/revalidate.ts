import "server-only";
import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_TAG, SETTINGS_TAG } from "@/lib/queries";

// One place that knows which public pages show catalog / settings data.
// The public queries (src/lib/queries.ts) are cached with `use cache` and
// tagged; updateTag expires those entries so the next visit sees the change
// at once. revalidatePath is kept as well so the pages themselves are rebuilt.
// Both only work inside Server Actions, which is where these helpers are called.

export function revalidateCatalogPages(opts: { categorySlugs?: (string | null | undefined)[]; productSlugs?: (string | null | undefined)[] } = {}) {
  updateTag(CATALOG_TAG);
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/products/[category]", "page");
  revalidatePath("/products/[category]/[product]", "page");
  revalidatePath("/sitemap.xml");
  for (const slug of new Set((opts.categorySlugs ?? []).filter(Boolean))) revalidatePath(`/products/${slug}`);
  for (const slug of new Set((opts.productSlugs ?? []).filter(Boolean))) revalidatePath(`/products/[category]/${slug}`);
}

export function revalidateAdminCatalog() {
  revalidatePath("/admin");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
}

/** Contact details, banner and social links appear on every public page. */
export function revalidateSettingsPages() {
  updateTag(SETTINGS_TAG);
  revalidatePath("/", "layout");
}
