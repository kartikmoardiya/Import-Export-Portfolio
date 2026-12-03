"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-guard";
import type { ActionResult } from "@/lib/catalog-types";
import { deleteEnquiry, updateEnquiry } from "@/lib/enquiries";
import { enquiryNotesSchema, enquiryStatusSchema, objectIdSchema } from "@/lib/validation";

async function save(id: string, patch: Parameters<typeof updateEnquiry>[1], message: string): Promise<ActionResult> {
  try {
    if (!(await updateEnquiry(id, patch))) return { ok: false, error: "This enquiry no longer exists." };
    revalidatePath("/admin");
    revalidatePath("/admin/enquiries");
    revalidatePath(`/admin/enquiries/${id}`);
    return { ok: true, message };
  } catch (error) {
    console.error("Enquiry update failed", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function setEnquiryStatusAction(id: string, status: string): Promise<ActionResult> {
  await requireAdmin();
  const parsed = enquiryStatusSchema.safeParse(status);
  if (!objectIdSchema.safeParse(id).success || !parsed.success) return { ok: false, error: "Invalid request." };
  return save(id, { status: parsed.data }, "Status updated.");
}

export async function saveEnquiryNotesAction(id: string, notes: string): Promise<ActionResult> {
  await requireAdmin();
  const parsed = enquiryNotesSchema.safeParse(notes);
  if (!objectIdSchema.safeParse(id).success || !parsed.success) {
    return { ok: false, error: parsed.error?.issues[0]?.message ?? "Invalid request." };
  }
  return save(id, { notes: parsed.data }, "Notes saved.");
}

export async function deleteEnquiryAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "Invalid request." };
  try {
    if (!(await deleteEnquiry(id))) return { ok: false, error: "This enquiry no longer exists." };
    revalidatePath("/admin");
    revalidatePath("/admin/enquiries");
    return { ok: true, message: "Enquiry deleted." };
  } catch (error) {
    console.error("Enquiry delete failed", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
