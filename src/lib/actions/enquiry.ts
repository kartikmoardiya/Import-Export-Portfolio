"use server";

import { headers } from "next/headers";
import { submitEnquiry, type SubmitResult } from "@/lib/enquiries";
import { createFormToken } from "@/lib/enquiry-guard";

// PUBLIC actions (no login): everything is validated and rate limited in the service.

export async function getEnquiryTokenAction(): Promise<string> {
  return createFormToken();
}

export async function submitEnquiryAction(input: unknown): Promise<SubmitResult> {
  const h = await headers();
  // Vercel sets x-forwarded-for itself; the first entry is the visitor.
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  try {
    return await submitEnquiry(input, { ip });
  } catch (error) {
    console.error("Enquiry submit failed", error);
    return { ok: false, error: "Sorry, your enquiry could not be saved. Please try again or contact us directly." };
  }
}
