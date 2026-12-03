"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import {
  ServiceError,
  deleteCategory,
  deleteProduct,
  discardUploads,
  duplicateProduct,
  isSlugTaken,
  moveCategory,
  saveCategory,
  saveProduct,
  saveSettingsValues,
  setCategoryActive,
} from "@/lib/catalog";
import type { ActionResult } from "@/lib/catalog-types";
import { revalidateAdminCatalog, revalidateCatalogPages, revalidateSettingsPages } from "@/lib/revalidate";
import {
  categoryInputSchema,
  objectIdSchema,
  productInputSchema,
  siteSettingsInputSchema,
} from "@/lib/validation";

// Every action: 1) checks the admin session, 2) validates input with zod,
// 3) calls the catalog service, 4) revalidates affected pages. They return
// { ok, message | error } instead of throwing so the UI can show a toast.

function fail(error: unknown): { ok: false; error: string; fieldErrors?: Record<string, string> } {
  if (error instanceof ServiceError) return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
  console.error("Admin action failed", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

function zodFail(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  const first = Object.entries(fieldErrors)[0];
  return {
    ok: false as const,
    error: first ? `${first[0]}: ${first[1]}` : "Please check the form.",
    fieldErrors,
  };
}

const withWarnings = (message: string, warnings: string[]) => (warnings.length ? `${message} ${warnings.join(" ")}` : message);

// ---------------------------------------------------------------- categories

export async function saveCategoryAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  const idCheck = id === null ? null : objectIdSchema.safeParse(id);
  if (idCheck && !idCheck.success) return { ok: false, error: "Invalid category." };
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  try {
    const saved = await saveCategory(id, parsed.data);
    revalidateCatalogPages({ categorySlugs: [saved.slug, saved.previousSlug] });
    revalidateAdminCatalog();
    return { ok: true, id: saved.id, message: withWarnings(id ? "Category saved." : "Category created.", saved.warnings) };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "Invalid category." };
  try {
    const done = await deleteCategory(id);
    revalidateCatalogPages({ categorySlugs: [done.slug] });
    revalidateAdminCatalog();
    return { ok: true, message: withWarnings("Category deleted.", done.warnings) };
  } catch (error) {
    return fail(error);
  }
}

export async function setCategoryActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success || typeof isActive !== "boolean") return { ok: false, error: "Invalid request." };
  try {
    const done = await setCategoryActive(id, isActive);
    revalidateCatalogPages({ categorySlugs: [done.slug] });
    revalidateAdminCatalog();
    return { ok: true, message: isActive ? "Category is visible." : "Category is hidden." };
  } catch (error) {
    return fail(error);
  }
}

export async function moveCategoryAction(id: string, direction: "up" | "down"): Promise<ActionResult> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success || (direction !== "up" && direction !== "down")) {
    return { ok: false, error: "Invalid request." };
  }
  try {
    await moveCategory(id, direction);
    revalidateCatalogPages();
    revalidateAdminCatalog();
    return { ok: true, message: "Order updated." };
  } catch (error) {
    return fail(error);
  }
}

// ------------------------------------------------------------------ products

export async function saveProductAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  const idCheck = id === null ? null : objectIdSchema.safeParse(id);
  if (idCheck && !idCheck.success) return { ok: false, error: "Invalid product." };
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  try {
    const saved = await saveProduct(id, parsed.data);
    revalidateCatalogPages({ categorySlugs: [saved.categorySlug], productSlugs: [saved.slug, saved.previousSlug] });
    revalidateAdminCatalog();
    return { ok: true, id: saved.id, message: withWarnings(id ? "Product saved." : "Product created.", saved.warnings) };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "Invalid product." };
  try {
    const done = await deleteProduct(id);
    revalidateCatalogPages({ productSlugs: [done.slug] });
    revalidateAdminCatalog();
    return { ok: true, message: withWarnings("Product deleted.", done.warnings) };
  } catch (error) {
    return fail(error);
  }
}

export async function duplicateProductAction(id: string): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "Invalid product." };
  try {
    const copy = await duplicateProduct(id);
    revalidateAdminCatalog();
    return { ok: true, id: copy.id, message: "Copied as an inactive draft. Review it, then switch it on." };
  } catch (error) {
    return fail(error);
  }
}

// ------------------------------------------------------------------ settings

export async function saveSettingsAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = siteSettingsInputSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  try {
    await saveSettingsValues(parsed.data);
    revalidateSettingsPages();
    revalidatePath("/admin/settings");
    return { ok: true, message: "Settings saved." };
  } catch (error) {
    return fail(error);
  }
}

// ------------------------------------------------------------------- uploads

/** Remove images uploaded in a form that was cancelled or whose image was removed before saving. */
export async function discardUploadsAction(publicIds: string[]): Promise<void> {
  await requireAdmin();
  const parsed = z.array(z.string().min(1).max(300)).max(40).safeParse(publicIds);
  if (!parsed.success || parsed.data.length === 0) return;
  try {
    await discardUploads(parsed.data);
  } catch (error) {
    console.error("discardUploads failed", error);
  }
}

/** Live "is this slug free?" check for the forms. Returns null when the slug is not valid. */
export async function checkSlugAction(
  kind: "category" | "product",
  slug: string,
  excludeId: string | null,
): Promise<{ available: boolean } | null> {
  await requireAdmin();
  if (kind !== "category" && kind !== "product") return null;
  const parsed = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(110).safeParse(slug);
  if (!parsed.success) return null;
  try {
    return { available: !(await isSlugTaken(kind, parsed.data, excludeId)) };
  } catch {
    return null;
  }
}
