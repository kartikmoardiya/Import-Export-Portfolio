import "server-only";
import { PURPOSE_LABELS, type Purpose } from "@/lib/enquiry-text";
import { formatQuantity, type QuantityUnit } from "@/lib/product-fields";
import { SITE_NAME, siteUrl } from "@/lib/site";

// Enquiry notification through Resend's HTTP API. The API key is only ever put in
// the Authorization header: never log it or include it in an error message.

export type EnquiryEmailData = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  productName: string;
  quantity: number;
  quantityUnit: QuantityUnit;
  purpose: Purpose | null;
  destinationPort: string;
  message: string;
};

export type EmailResult = { ok: true; id: string } | { ok: false; error: string };

export function enquiryEmailText(e: EnquiryEmailData): string {
  const rows: [string, string][] = [
    ["Name", e.name],
    ["Company", e.company],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Country", e.country],
    ["Product", e.productName],
    ["Quantity", formatQuantity(e.quantity, e.quantityUnit)],
    ["Purpose", e.purpose ? PURPOSE_LABELS[e.purpose] : ""],
    ["Destination port", e.destinationPort],
  ];
  return [
    "New enquiry from the website",
    "",
    ...rows.map(([label, value]) => `${label}: ${value || "-"}`),
    "",
    "Message:",
    e.message || "-",
    "",
    `Open in admin: ${siteUrl()}/admin/enquiries/${e.id}`,
  ].join("\n");
}

export async function sendEnquiryEmail(e: EnquiryEmailData): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = process.env.ENQUIRY_TO_EMAIL?.trim();
  if (!key) return { ok: false, error: "RESEND_API_KEY is not set" };
  if (!to) return { ok: false, error: "ENQUIRY_TO_EMAIL is not set" };
  // Without a verified domain, Resend only allows this sender and only delivers to the account owner.
  const from = process.env.ENQUIRY_FROM_EMAIL?.trim() || `${SITE_NAME} Website <onboarding@resend.dev>`;
  const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: to.split(",").map((s) => s.trim()).filter(Boolean),
        reply_to: e.email,
        subject: oneLine(`New enquiry: ${e.productName || "general"} from ${e.name} (${e.country})`).slice(0, 200),
        text: enquiryEmailText(e),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !body.id) {
      const reason = String(body.message ?? "no details").split(key).join("[key]");
      return { ok: false, error: `Resend ${res.status}: ${reason}`.slice(0, 300) };
    }
    return { ok: true, id: body.id };
  } catch (error) {
    // Only the error name: a fetch error message could quote request headers.
    return { ok: false, error: `Could not reach Resend (${error instanceof Error ? error.name : "error"})` };
  }
}
