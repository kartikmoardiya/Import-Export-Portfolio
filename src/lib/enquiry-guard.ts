import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { dbConnect } from "@/lib/db";
import { MIN_FILL_MS } from "@/lib/enquiry-text";
import { RateLimit } from "@/models/RateLimit";

// Spam protection for the public enquiry form: signed start time (minimum fill
// time) and a per-IP limit. The honeypot is checked in enquiries.ts.

export const ENQUIRY_LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;
const TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function sign(value: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`enquiry-form:${value}`).digest("base64url");
}

/** Issued when the form is shown. Signed, so a bot cannot invent an older start time. */
export function createFormToken(now = Date.now()): string {
  return `${now}.${sign(String(now))}`;
}

export function checkFormToken(token: unknown, now = Date.now()): "ok" | "too_fast" | "invalid" {
  if (typeof token !== "string") return "invalid";
  const [issued, signature = ""] = token.split(".");
  const expected = Buffer.from(sign(issued));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";
  const age = now - Number(issued);
  if (age > TOKEN_MAX_AGE_MS) return "invalid";
  return age < MIN_FILL_MS ? "too_fast" : "ok";
}

/** IP addresses are stored hashed. */
export function rateLimitKey(ip: string): string {
  return `enquiry:${createHash("sha256").update(ip).digest("hex").slice(0, 32)}`;
}

/** Counts this attempt and returns false when the IP is over ENQUIRY_LIMIT in the current hour. */
export async function takeEnquirySlot(ip: string, now = new Date()): Promise<boolean> {
  await dbConnect();
  const key = rateLimitKey(ip);
  // Reset an expired window the TTL monitor has not removed yet.
  await RateLimit.deleteOne({ key, expiresAt: { $lte: now } });
  const bump = () =>
    RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + WINDOW_MS) } },
      { upsert: true, returnDocument: "after" },
    ).lean();
  // Two first requests at once can both try to insert; the retry then updates.
  const doc = await bump().catch((error: { code?: number }) => {
    if (error?.code === 11000) return bump();
    throw error;
  });
  return (doc?.count ?? 1) <= ENQUIRY_LIMIT;
}
