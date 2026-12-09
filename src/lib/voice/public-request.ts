import "server-only";
import { siteUrl } from "@/lib/site";

// Small checks shared by the public voice routes.

/** The visitor's IP. Vercel sets x-forwarded-for itself; the first entry is the visitor. */
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

/**
 * Only our own pages may call the routes. Browsers always send Origin on a POST
 * and Sec-Fetch-Site on modern browsers; a script elsewhere can fake them, which
 * is why the IP and daily limits exist too.
 */
export function fromOwnSite(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set([new URL(request.url).origin, siteUrl()]);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) allowed.add(`${request.headers.get("x-forwarded-proto") ?? "https"}://${host}`);
  return allowed.has(origin);
}

export const noStore = { "Cache-Control": "no-store" };
