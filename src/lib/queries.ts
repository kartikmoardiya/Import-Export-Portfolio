import "server-only";
import { dbConnect } from "@/lib/db";
import { Category, Enquiry, Product } from "@/models";
import { getSettingsValues } from "@/lib/catalog";
import { publicValue } from "@/lib/placeholder";
import type { SettingsValues } from "@/lib/settings-fields";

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
