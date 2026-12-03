// Small helpers shared by the public pages (safe to import anywhere).

export const SITE_NAME = "Jay Dwarkesh";
export const SITE_TAGLINE = "Dehydrated onion and garlic, packed for export";

/** Public base URL (no trailing slash). Set NEXT_PUBLIC_SITE_URL in production. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const raw = explicit || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return raw.replace(/\/+$/, "");
}

/** Digits only, for wa.me links. "" when the number is unusable. */
export function whatsappDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 ? digits : "";
}

export function whatsappLink(number: string, text?: string): string {
  const digits = whatsappDigits(number);
  if (!digits) return "";
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Tinted background per onion type (design proposal section 3). */
export function tintFor(slug: string): { bg: string; ring: string } {
  const s = slug.toLowerCase();
  if (s.includes("red")) return { bg: "#F6DDE1", ring: "#B3263E" };
  if (s.includes("pink")) return { bg: "#F9E3EA", ring: "#E58AA8" };
  if (s.includes("toast")) return { bg: "#F1DFC8", ring: "#B9783A" };
  if (s.includes("fried")) return { bg: "#F7E6BC", ring: "#D9962B" };
  if (s.includes("garlic")) return { bg: "#EFE9D2", ring: "#9C8F5E" };
  return { bg: "#F2EBDB", ring: "#8A7A9A" };
}

/** The "size" spec of a product (Size, Mesh size, ...), if it has one. */
export function sizeSpec(specs: { label: string; value: string }[]): string {
  return specs.find((s) => /size|mesh/i.test(s.label))?.value ?? "";
}
