// Enquiry constants and pre-filled texts. Client-safe.
import { formatQuantity, type QuantityUnit } from "@/lib/product-fields";

export const PURPOSES = ["reselling", "own_use", "other"] as const;
export type Purpose = (typeof PURPOSES)[number];
export const PURPOSE_LABELS: Record<Purpose, string> = { reselling: "Reselling", own_use: "Own use", other: "Other" };

export const MIN_FILL_MS = 3000;
/** Name of the hidden field that only bots fill in. */
export const HONEYPOT_FIELD = "website";

export function defaultMessage(productName?: string): string {
  return productName
    ? `Hello, I am interested in ${productName}. Please send me your price, packing options and specifications.`
    : "Hello, I am interested in your products. Please send me your price, packing options and specifications.";
}

/** WhatsApp pre-filled text; product and quantity are added when known. */
export function whatsappText(productName?: string, quantity?: string, unit?: QuantityUnit): string {
  const n = Number(quantity);
  const qty = unit && Number.isFinite(n) && n > 0 ? formatQuantity(n, unit) : "";
  if (productName) return `Hello Jay Dwarkesh, I would like to know the price of: ${productName}.${qty ? ` Quantity: ${qty}.` : ""}`;
  if (qty) return `Hello Jay Dwarkesh, I would like to know the price. Quantity: ${qty}.`;
  return "Hello Jay Dwarkesh, I would like to know more about your products.";
}
