import "server-only";
import { Types } from "mongoose";
import { dbConnect } from "@/lib/db";
import { deleteImages } from "@/lib/cloudinary";
import { isManagedPublicId } from "@/lib/image-rules";
import type { Moq } from "@/lib/product-fields";
import { slugify } from "@/lib/slug";
import { Category, Product, SiteSettings, SITE_SETTINGS_KEY } from "@/models";
import { EXTRA_KEYS, TOP_LEVEL_KEYS, type SettingsValues } from "@/lib/settings-fields";
import type { CategoryInput, ProductInput, SiteSettingsInput } from "@/lib/validation";
import type {
  CategoryFormData,
  CategoryOption,
  CategoryRow,
  ImageDTO,
  ProductFormData,
  ProductListResult,
} from "@/lib/catalog-types";

// Catalog service: all database + Cloudinary logic for categories, products and
// settings. It does NOT check the session; only call it from server actions
// (src/lib/actions/catalog.ts) that call requireAdmin() first, or from scripts.

export const PRODUCT_PAGE_SIZE = 20;

/** An expected, user-facing problem (duplicate slug, blocked delete, ...). */
export class ServiceError extends Error {
  fieldErrors?: Record<string, string>;
  constructor(message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ServiceError";
    this.fieldErrors = fieldErrors;
  }
}

type CatLean = {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  parent?: Types.ObjectId | null;
  description?: string;
  image?: ImageDTO | null;
  sortOrder: number;
  isActive: boolean;
};

const sid = (v: unknown) => String(v);
const bySortThenName = (a: CatLean, b: CatLean) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

async function allCategories(): Promise<CatLean[]> {
  await dbConnect();
  return (await Category.find().lean()) as unknown as CatLean[];
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: number }).code === 11000;
}

function checkImages(images: ImageDTO[], folder: "categories" | "products") {
  for (const img of images) {
    if (!isManagedPublicId(img.publicId, folder)) {
      throw new ServiceError("An image does not belong to this section. Upload it again.");
    }
  }
}

/**
 * Delete images from Cloudinary, but only those that no product or category
 * references any more (a duplicated product shares its images with the original).
 * Never throws. Returns ids that could not be deleted.
 */
export async function deleteUnreferencedImages(publicIds: string[]): Promise<string[]> {
  const ids = [...new Set(publicIds.filter(Boolean))];
  if (ids.length === 0) return [];
  await dbConnect();
  const [inProducts, inCategories] = await Promise.all([
    Product.find({ "images.publicId": { $in: ids } }, { "images.publicId": 1 }).lean(),
    Category.find({ "image.publicId": { $in: ids } }, { "image.publicId": 1 }).lean(),
  ]);
  const used = new Set<string>();
  for (const p of inProducts as unknown as { images: ImageDTO[] }[]) p.images.forEach((i) => used.add(i.publicId));
  for (const c of inCategories as unknown as { image?: ImageDTO | null }[]) if (c.image) used.add(c.image.publicId);
  return deleteImages(ids.filter((id) => !used.has(id)));
}

// ---------------------------------------------------------------- categories

/** "Parent > Child" label for a category id, using the given lookup. */
function pathLabel(id: string, byId: Map<string, CatLean>): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  let cur: CatLean | undefined = byId.get(id);
  while (cur && !seen.has(sid(cur._id))) {
    seen.add(sid(cur._id));
    parts.unshift(cur.name);
    cur = cur.parent ? byId.get(sid(cur.parent)) : undefined;
  }
  return parts.join(" > ");
}

/** Ids of a category and everything below it. */
function descendantIds(rootId: string, cats: CatLean[]): Set<string> {
  const result = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of cats) {
      if (c.parent && result.has(sid(c.parent)) && !result.has(sid(c._id))) {
        result.add(sid(c._id));
        grew = true;
      }
    }
  }
  return result;
}

/** Categories in tree order (each parent followed by its children) with counts. */
export async function listCategoryRows(): Promise<CategoryRow[]> {
  const cats = await allCategories();
  const counts = (await Product.aggregate([{ $group: { _id: "$category", n: { $sum: 1 } } }])) as {
    _id: Types.ObjectId;
    n: number;
  }[];
  const productCount = new Map(counts.map((c) => [sid(c._id), c.n]));
  const byId = new Map(cats.map((c) => [sid(c._id), c]));
  const childrenOf = (parentId: string | null) =>
    cats.filter((c) => (c.parent ? sid(c.parent) : null) === parentId).sort(bySortThenName);

  const rows: CategoryRow[] = [];
  const walk = (parentId: string | null, depth: number, guard: Set<string>) => {
    const siblings = childrenOf(parentId);
    siblings.forEach((c, i) => {
      const id = sid(c._id);
      if (guard.has(id)) return; // corrupt data (cycle): never loop forever
      guard.add(id);
      rows.push({
        id,
        name: c.name,
        slug: c.slug,
        parentId,
        parentName: parentId ? (byId.get(parentId)?.name ?? null) : null,
        depth,
        productCount: productCount.get(id) ?? 0,
        childCount: childrenOf(id).length,
        isActive: c.isActive,
        sortOrder: c.sortOrder,
        imageUrl: c.image?.url ?? null,
        canMoveUp: i > 0,
        canMoveDown: i < siblings.length - 1,
      });
      walk(id, depth + 1, guard);
    });
  };
  walk(null, 0, new Set());
  return rows;
}

/** Dropdown options (full path labels). Pass excludeId to leave out a category and its descendants. */
export async function listCategoryOptions(excludeId?: string): Promise<CategoryOption[]> {
  const cats = await allCategories();
  const byId = new Map(cats.map((c) => [sid(c._id), c]));
  const excluded = excludeId ? descendantIds(excludeId, cats) : new Set<string>();
  return cats
    .filter((c) => !excluded.has(sid(c._id)))
    .map((c) => ({ id: sid(c._id), label: pathLabel(sid(c._id), byId) + (c.isActive ? "" : " (hidden)") }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export async function getCategoryForm(id: string): Promise<CategoryFormData | null> {
  await dbConnect();
  if (!Types.ObjectId.isValid(id)) return null;
  const c = (await Category.findById(id).lean()) as unknown as CatLean | null;
  if (!c) return null;
  return {
    id: sid(c._id),
    name: c.name,
    slug: c.slug,
    parentId: c.parent ? sid(c.parent) : "",
    description: c.description ?? "",
    image: c.image ? { url: c.image.url, publicId: c.image.publicId } : null,
    isActive: c.isActive,
  };
}

async function nextSortOrder(parentId: string | null): Promise<number> {
  const last = (await Category.findOne({ parent: parentId }).sort({ sortOrder: -1 }).select("sortOrder").lean()) as {
    sortOrder: number;
  } | null;
  return last ? last.sortOrder + 1 : 0;
}

export async function saveCategory(
  id: string | null,
  input: CategoryInput,
): Promise<{ id: string; slug: string; previousSlug: string | null; warnings: string[] }> {
  await dbConnect();
  const slug = input.slug ?? slugify(input.name);
  if (!slug) throw new ServiceError("Could not make a URL slug from this name.", { slug: "Enter a slug" });

  const taken = await Category.exists({ slug, ...(id ? { _id: { $ne: id } } : {}) });
  if (taken) throw new ServiceError("This slug is already used by another category.", { slug: "Slug already in use" });

  const parentId = input.parent ?? null;
  if (parentId) {
    const cats = await allCategories();
    const byId = new Map(cats.map((c) => [sid(c._id), c]));
    if (!byId.has(parentId)) throw new ServiceError("The parent category no longer exists.", { parentId: "Not found" });
    if (id) {
      if (parentId === id) {
        throw new ServiceError("A category cannot be its own parent.", { parentId: "Cannot be itself" });
      }
      if (descendantIds(id, cats).has(parentId)) {
        throw new ServiceError("The parent cannot be one of this category's own sub-categories.", {
          parentId: "Would create a loop",
        });
      }
    }
  }

  const image = input.image ?? null;
  if (image) checkImages([image], "categories");

  const fields = {
    name: input.name,
    slug,
    parent: parentId,
    description: input.description ?? "",
    image,
    isActive: input.isActive,
  };

  try {
    if (!id) {
      const created = await Category.create({ ...fields, sortOrder: await nextSortOrder(parentId) });
      return { id: sid(created._id), slug, previousSlug: null, warnings: [] };
    }

    const existing = (await Category.findById(id).lean()) as unknown as CatLean | null;
    if (!existing) throw new ServiceError("This category no longer exists.");
    const oldParent = existing.parent ? sid(existing.parent) : null;
    const sortOrder = oldParent === parentId ? existing.sortOrder : await nextSortOrder(parentId);
    await Category.updateOne({ _id: id }, { $set: { ...fields, sortOrder } });

    const warnings: string[] = [];
    if (existing.image && existing.image.publicId !== image?.publicId) {
      const failed = await deleteUnreferencedImages([existing.image.publicId]);
      if (failed.length) warnings.push("The old image could not be removed from Cloudinary.");
    }
    return { id, slug, previousSlug: existing.slug, warnings };
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ServiceError("This slug is already used by another category.", { slug: "Slug already in use" });
    }
    throw error;
  }
}

export async function deleteCategory(id: string): Promise<{ slug: string; warnings: string[] }> {
  await dbConnect();
  const cat = (await Category.findById(id).lean()) as unknown as CatLean | null;
  if (!cat) throw new ServiceError("This category no longer exists.");

  const [products, children] = await Promise.all([
    Product.countDocuments({ category: id }),
    Category.countDocuments({ parent: id }),
  ]);
  if (products > 0 || children > 0) {
    const parts: string[] = [];
    if (products > 0) parts.push(`${products} product${products === 1 ? "" : "s"}`);
    if (children > 0) parts.push(`${children} sub-categor${children === 1 ? "y" : "ies"}`);
    throw new ServiceError(
      `"${cat.name}" cannot be deleted because it still has ${parts.join(" and ")}. Move or delete them first.`,
    );
  }

  await Category.deleteOne({ _id: id });
  const warnings: string[] = [];
  if (cat.image) {
    const failed = await deleteUnreferencedImages([cat.image.publicId]);
    if (failed.length) warnings.push("The image could not be removed from Cloudinary.");
  }
  return { slug: cat.slug, warnings };
}

export async function setCategoryActive(id: string, isActive: boolean): Promise<{ slug: string }> {
  await dbConnect();
  const cat = (await Category.findByIdAndUpdate(id, { $set: { isActive } }).lean()) as unknown as CatLean | null;
  if (!cat) throw new ServiceError("This category no longer exists.");
  return { slug: cat.slug };
}

/** Swap a category with its previous/next sibling. Renumbers siblings 0..n-1 so duplicates never break ordering. */
export async function moveCategory(id: string, direction: "up" | "down"): Promise<void> {
  await dbConnect();
  const cat = (await Category.findById(id).lean()) as unknown as CatLean | null;
  if (!cat) throw new ServiceError("This category no longer exists.");
  const siblings = ((await Category.find({ parent: cat.parent ?? null }).lean()) as unknown as CatLean[]).sort(
    bySortThenName,
  );
  const from = siblings.findIndex((c) => sid(c._id) === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= siblings.length) return;
  [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
  await Category.bulkWrite(
    siblings.map((c, i) => ({ updateOne: { filter: { _id: c._id }, update: { $set: { sortOrder: i } } } })),
  );
}

// ------------------------------------------------------------------ products

type ProdLean = {
  _id: Types.ObjectId;
  category: Types.ObjectId;
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  specs: { label: string; value: string }[];
  images: ImageDTO[];
  isFeatured: boolean;
  isActive: boolean;
  seoTitle?: string;
  seoDescription?: string;
  moq?: Moq | null;
  packSizes?: string[];
  packagingType?: string;
  updatedAt: Date;
};

export type ProductListFilters = { q?: string; category?: string; active?: "yes" | "no"; page?: number };

export async function listProducts(filters: ProductListFilters): Promise<ProductListResult> {
  await dbConnect();
  const filter: Record<string, unknown> = {};
  if (filters.q?.trim()) filter.name = { $regex: escapeRegex(filters.q.trim()), $options: "i" };
  if (filters.active === "yes") filter.isActive = true;
  if (filters.active === "no") filter.isActive = false;

  const cats = await allCategories();
  if (filters.category && Types.ObjectId.isValid(filters.category)) {
    // Selecting a parent also shows the products of its sub-categories.
    filter.category = { $in: [...descendantIds(filters.category, cats)] };
  }

  const total = await Product.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / PRODUCT_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(filters.page ?? 1)), pages);
  const docs = (await Product.find(filter)
    .sort({ updatedAt: -1, _id: -1 })
    .skip((page - 1) * PRODUCT_PAGE_SIZE)
    .limit(PRODUCT_PAGE_SIZE)
    .lean()) as unknown as ProdLean[];

  const byId = new Map(cats.map((c) => [sid(c._id), c]));
  return {
    rows: docs.map((p) => ({
      id: sid(p._id),
      name: p.name,
      slug: p.slug,
      categoryLabel: pathLabel(sid(p.category), byId) || "(no category)",
      imageUrl: p.images[0]?.url ?? null,
      isFeatured: p.isFeatured,
      isActive: p.isActive,
      updatedAt: p.updatedAt.toISOString(),
    })),
    total,
    page,
    pages,
    pageSize: PRODUCT_PAGE_SIZE,
  };
}

export async function getProductForm(id: string): Promise<ProductFormData | null> {
  await dbConnect();
  if (!Types.ObjectId.isValid(id)) return null;
  const p = (await Product.findById(id).lean()) as unknown as ProdLean | null;
  if (!p) return null;
  return {
    id: sid(p._id),
    categoryId: sid(p.category),
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription ?? "",
    description: p.description ?? "",
    specs: p.specs.map((s) => ({ label: s.label, value: s.value })),
    images: p.images.map((i) => ({ url: i.url, publicId: i.publicId })),
    isFeatured: p.isFeatured,
    isActive: p.isActive,
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    moq: p.moq ? { value: p.moq.value, unit: p.moq.unit } : null,
    packSizes: [...(p.packSizes ?? [])],
    packagingType: p.packagingType ?? "",
  };
}

export async function saveProduct(
  id: string | null,
  input: ProductInput,
): Promise<{ id: string; slug: string; previousSlug: string | null; categorySlug: string; warnings: string[] }> {
  await dbConnect();
  const slug = input.slug ?? slugify(input.name);
  if (!slug) throw new ServiceError("Could not make a URL slug from this name.", { slug: "Enter a slug" });

  const category = (await Category.findById(input.category).lean()) as unknown as CatLean | null;
  if (!category) throw new ServiceError("Choose a category.", { categoryId: "Choose a category" });

  const taken = await Product.exists({ slug, ...(id ? { _id: { $ne: id } } : {}) });
  if (taken) throw new ServiceError("This slug is already used by another product.", { slug: "Slug already in use" });

  const seen = new Set<string>();
  const images = input.images.filter((i) => !seen.has(i.publicId) && seen.add(i.publicId));
  checkImages(images, "products");

  const fields = {
    category: input.category,
    name: input.name,
    slug,
    shortDescription: input.shortDescription ?? "",
    description: input.description ?? "",
    specs: input.specs,
    images,
    isFeatured: input.isFeatured,
    isActive: input.isActive,
    seoTitle: input.seoTitle ?? "",
    seoDescription: input.seoDescription ?? "",
    moq: input.moq ?? null,
    packSizes: input.packSizes,
    packagingType: input.packagingType ?? "",
  };

  try {
    if (!id) {
      const created = await Product.create(fields);
      return { id: sid(created._id), slug, previousSlug: null, categorySlug: category.slug, warnings: [] };
    }
    const existing = (await Product.findById(id).lean()) as unknown as ProdLean | null;
    if (!existing) throw new ServiceError("This product no longer exists.");
    await Product.updateOne({ _id: id }, { $set: fields });

    const warnings: string[] = [];
    const keep = new Set(images.map((i) => i.publicId));
    const removed = existing.images.map((i) => i.publicId).filter((p) => !keep.has(p));
    if (removed.length) {
      const failed = await deleteUnreferencedImages(removed);
      if (failed.length) warnings.push(`${failed.length} removed image(s) could not be deleted from Cloudinary.`);
    }
    return { id, slug, previousSlug: existing.slug, categorySlug: category.slug, warnings };
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ServiceError("This slug is already used by another product.", { slug: "Slug already in use" });
    }
    throw error;
  }
}

export async function deleteProduct(id: string): Promise<{ slug: string; warnings: string[] }> {
  await dbConnect();
  const p = (await Product.findById(id).lean()) as unknown as ProdLean | null;
  if (!p) throw new ServiceError("This product no longer exists.");
  await Product.deleteOne({ _id: id });
  const warnings: string[] = [];
  if (p.images.length) {
    const failed = await deleteUnreferencedImages(p.images.map((i) => i.publicId));
    if (failed.length) warnings.push(`${failed.length} image(s) could not be deleted from Cloudinary.`);
  }
  return { slug: p.slug, warnings };
}

/** Copy a product as an inactive, non-featured draft whose slug ends in "-copy". Images are shared until edited. */
export async function duplicateProduct(id: string): Promise<{ id: string; slug: string }> {
  await dbConnect();
  const p = (await Product.findById(id).lean()) as unknown as ProdLean | null;
  if (!p) throw new ServiceError("This product no longer exists.");

  let slug = `${p.slug}-copy`.slice(0, 110);
  for (let n = 2; await Product.exists({ slug }); n++) slug = `${p.slug}-copy-${n}`.slice(0, 110);

  const created = await Product.create({
    category: p.category,
    name: `${p.name} (copy)`.slice(0, 160),
    slug,
    shortDescription: p.shortDescription ?? "",
    description: p.description ?? "",
    specs: p.specs.map((s) => ({ label: s.label, value: s.value })),
    images: p.images.map((i) => ({ url: i.url, publicId: i.publicId })),
    isFeatured: false,
    isActive: false,
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    ...(p.moq && { moq: { value: p.moq.value, unit: p.moq.unit } }),
    packSizes: [...(p.packSizes ?? [])],
    packagingType: p.packagingType ?? "",
  });
  return { id: sid(created._id), slug };
}

// ------------------------------------------------------------------ settings

/** Flat key -> string map of every settings field ("" when never set). */
export async function getSettingsValues(): Promise<SettingsValues> {
  await dbConnect();
  const doc = (await SiteSettings.findOne({ key: SITE_SETTINGS_KEY }).lean()) as unknown as Record<
    string,
    unknown
  > | null;
  const extra = (doc?.extra ?? {}) as Record<string, unknown>;
  const values: SettingsValues = {};
  for (const k of TOP_LEVEL_KEYS) values[k] = typeof doc?.[k] === "string" ? (doc[k] as string) : "";
  for (const k of EXTRA_KEYS) values[k] = typeof extra[k] === "string" ? (extra[k] as string) : "";
  return values;
}

export async function saveSettingsValues(input: SiteSettingsInput): Promise<void> {
  await dbConnect();
  const set: Record<string, string> = {};
  for (const k of TOP_LEVEL_KEYS) set[k] = input[k] ?? "";
  // Per-key $set keeps any other keys that may already be inside `extra`.
  for (const k of EXTRA_KEYS) set[`extra.${k}`] = input[k] ?? "";
  await SiteSettings.updateOne({ key: SITE_SETTINGS_KEY }, { $set: set }, { upsert: true });
}

// --------------------------------------------------------- upload clean-up

/**
 * Delete freshly uploaded images the user abandoned (removed before saving, or
 * form cancelled). Only managed folders, and only if nothing references them.
 */
export async function discardUploads(publicIds: string[]): Promise<void> {
  const allowed = publicIds.filter((p) => isManagedPublicId(p, "products") || isManagedPublicId(p, "categories"));
  await deleteUnreferencedImages(allowed);
}

/** Is this slug already used by another category / product? */
export async function isSlugTaken(kind: "category" | "product", slug: string, excludeId?: string | null) {
  await dbConnect();
  const exclude = excludeId && Types.ObjectId.isValid(excludeId) ? { _id: { $ne: excludeId } } : {};
  const found = kind === "category" ? await Category.exists({ slug, ...exclude }) : await Product.exists({ slug, ...exclude });
  return Boolean(found);
}
