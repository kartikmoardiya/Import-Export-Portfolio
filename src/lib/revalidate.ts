import "server-only";
import { revalidatePath } from "next/cache";

// One place that knows which public pages show catalog / settings data.
// The public pages are built in a later step; when their routes are final,
// adjust the patterns here (revalidating a path that does not exist is harmless).

export function revalidateCatalogPages(opts: { categorySlugs?: (string | null | undefined)[]; productSlugs?: (string | null | undefined)[] } = {}) {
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
  revalidatePath("/", "layout");
}
