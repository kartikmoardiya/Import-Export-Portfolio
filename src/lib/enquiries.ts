import "server-only";
import { Types } from "mongoose";
import { dbConnect } from "@/lib/db";
import { sendEnquiryEmail, type EmailResult, type EnquiryEmailData } from "@/lib/enquiry-email";
import { checkFormToken, takeEnquirySlot } from "@/lib/enquiry-guard";
import { HONEYPOT_FIELD, PURPOSE_LABELS, type Purpose } from "@/lib/enquiry-text";
import { UNIT_LABELS, type QuantityUnit } from "@/lib/product-fields";
import { enquiryInputSchema, fieldErrorsOf } from "@/lib/validation";
import { Enquiry, ENQUIRY_STATUSES, Product } from "@/models";

// Enquiry service. The list / update functions do NOT check the session: only call
// them from admin pages, actions and routes that did so first, or from scripts.

export type SubmitResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export type SubmitOptions = {
  ip: string;
  sendEmail?: (data: EnquiryEmailData) => Promise<EmailResult>;
  now?: number;
};

/** The whole public submit: spam checks, validation, save, then email. */
export async function submitEnquiry(raw: unknown, opts: SubmitOptions): Promise<SubmitResult> {
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  // Bots that fill the hidden field get a normal "success" and nothing happens.
  if (typeof body[HONEYPOT_FIELD] === "string" && body[HONEYPOT_FIELD] !== "") return { ok: true };

  const parsed = enquiryInputSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }

  const timing = checkFormToken(body.token, opts.now);
  if (timing === "too_fast") return { ok: false, error: "That was very fast. Please wait a few seconds and send again." };
  if (timing === "invalid") return { ok: false, error: "This form has expired. Please reload the page and try again." };

  await dbConnect();
  if (!(await takeEnquirySlot(opts.ip))) {
    return { ok: false, error: "Too many enquiries from your connection. Please try again in an hour, or contact us on WhatsApp." };
  }

  const input = parsed.data;
  const product = input.product ? await Product.findById(input.product).select("name").lean() : null;
  const fields = {
    productName: product?.name ?? "",
    name: input.name,
    company: input.company ?? "",
    email: input.email,
    phone: `${input.phoneCode} ${input.phone}`,
    country: input.country,
    quantity: input.quantity,
    quantityUnit: input.quantityUnit,
    purpose: input.purpose ?? null,
    destinationPort: input.destinationPort ?? "",
    message: input.message ?? "",
  };

  // Save first: a mail problem must never lose an enquiry.
  const saved = await Enquiry.create({ ...fields, product: product?._id ?? null });
  const id = String(saved._id);

  let result: EmailResult;
  try {
    result = await (opts.sendEmail ?? sendEnquiryEmail)({ id, ...fields });
  } catch {
    result = { ok: false, error: "Sending the email failed unexpectedly" };
  }
  try {
    await Enquiry.updateOne(
      { _id: id },
      { $set: result.ok ? { emailStatus: "sent", emailId: result.id } : { emailStatus: "failed", emailError: result.error } },
    );
  } catch (error) {
    console.error("Could not record the email status of enquiry", id, error);
  }
  if (!result.ok) console.error(`Enquiry ${id} saved, but the email was not sent: ${result.error}`);
  return { ok: true };
}

// ---------------------------------------------------------------------- admin

export const ENQUIRY_PAGE_SIZE = 20;
const CSV_LIMIT = 10_000;
/** A "pending" email older than this means the request died before sending. */
const STALE_PENDING_MS = 5 * 60 * 1000;

export type EnquiryFilters = {
  q?: string;
  status?: string;
  /** Product id. */
  product?: string;
  /** YYYY-MM-DD, both inclusive, India time. */
  from?: string;
  to?: string;
  /** "failed" = only enquiries whose email notification was not sent. */
  email?: string;
  page?: number;
};

export type EnquiryRecord = {
  id: string;
  createdAt: string;
  productId: string | null;
  productName: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  quantity: number | null;
  quantityUnit: QuantityUnit | null;
  purpose: Purpose | null;
  destinationPort: string;
  message: string;
  status: (typeof ENQUIRY_STATUSES)[number];
  notes: string;
  emailFailed: boolean;
  emailError: string;
};

const emailNotSent = (): Record<string, unknown> => ({
  $or: [{ emailStatus: "failed" }, { emailStatus: "pending", createdAt: { $lt: new Date(Date.now() - STALE_PENDING_MS) } }],
});

function day(value: string | undefined, time: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T${time}+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function buildFilter(f: EnquiryFilters): Record<string, unknown> {
  const and: Record<string, unknown>[] = [];
  if ((ENQUIRY_STATUSES as readonly string[]).includes(f.status ?? "")) and.push({ status: f.status });
  if (f.product && /^[a-f\d]{24}$/i.test(f.product)) and.push({ product: new Types.ObjectId(f.product) });
  const from = day(f.from, "00:00:00.000");
  const to = day(f.to, "23:59:59.999");
  if (from || to) and.push({ createdAt: { ...(from && { $gte: from }), ...(to && { $lte: to }) } });
  const q = f.q?.trim().slice(0, 100);
  if (q) {
    const regex = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    and.push({ $or: [{ name: regex }, { email: regex }, { company: regex }] });
  }
  if (f.email === "failed") and.push(emailNotSent());
  return and.length ? { $and: and } : {};
}

function toRecord(d: Record<string, unknown>): EnquiryRecord {
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const created = d.createdAt as Date;
  const status = d.emailStatus;
  return {
    id: String(d._id),
    createdAt: created.toISOString(),
    productId: d.product ? String(d.product) : null,
    productName: str(d.productName),
    name: str(d.name),
    company: str(d.company),
    email: str(d.email),
    phone: str(d.phone),
    country: str(d.country),
    quantity: typeof d.quantity === "number" ? d.quantity : null,
    quantityUnit: (d.quantityUnit as QuantityUnit) ?? null,
    purpose: (d.purpose as Purpose) ?? null,
    destinationPort: str(d.destinationPort),
    message: str(d.message),
    status: (d.status as EnquiryRecord["status"]) ?? "new",
    notes: str(d.notes),
    emailFailed: status === "failed" || (status === "pending" && Date.now() - created.getTime() > STALE_PENDING_MS),
    emailError: str(d.emailError),
  };
}

const asRecord = (d: unknown) => toRecord(d as Record<string, unknown>);

export async function listEnquiries(filters: EnquiryFilters) {
  await dbConnect();
  const filter = buildFilter(filters);
  const total = await Enquiry.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / ENQUIRY_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(filters.page ?? 1)), pages);
  const docs = await Enquiry.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * ENQUIRY_PAGE_SIZE)
    .limit(ENQUIRY_PAGE_SIZE)
    .lean();
  return { rows: docs.map(asRecord), total, page, pages };
}

export async function getEnquiry(id: string): Promise<EnquiryRecord | null> {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  await dbConnect();
  const doc = await Enquiry.findById(id).lean();
  return doc ? asRecord(doc) : null;
}

/** Products that appear in at least one enquiry, for the filter dropdown. */
export async function listEnquiryProducts(): Promise<{ id: string; name: string }[]> {
  await dbConnect();
  const rows = await Enquiry.aggregate<{ _id: unknown; name: string }>([
    { $match: { product: { $ne: null } } },
    { $sort: { createdAt: 1 } },
    { $group: { _id: "$product", name: { $last: "$productName" } } },
  ]);
  return rows.map((r) => ({ id: String(r._id), name: r.name || "(unnamed)" })).sort((a, b) => a.name.localeCompare(b.name));
}

/** New enquiries nobody was emailed about; shown as a warning on the dashboard. */
export async function countUnsentEmails(): Promise<number> {
  await dbConnect();
  return Enquiry.countDocuments({ status: "new", ...emailNotSent() });
}

export async function updateEnquiry(id: string, patch: { status?: EnquiryRecord["status"]; notes?: string }): Promise<boolean> {
  await dbConnect();
  const res = await Enquiry.updateOne({ _id: id }, { $set: patch }, { runValidators: true });
  return res.matchedCount === 1;
}

/** Permanently delete one enquiry. Returns false when it does not exist. */
export async function deleteEnquiry(id: string): Promise<boolean> {
  await dbConnect();
  const res = await Enquiry.deleteOne({ _id: id });
  return res.deletedCount === 1;
}

/** Quote every cell, and stop spreadsheet programs from running text as a formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function enquiriesCsv(filters: EnquiryFilters): Promise<string> {
  await dbConnect();
  const docs = await Enquiry.find(buildFilter(filters)).sort({ createdAt: -1, _id: -1 }).limit(CSV_LIMIT).lean();
  const date = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const header = ["Date (IST)", "Status", "Name", "Company", "Email", "Phone", "Country", "Product", "Quantity", "Unit", "Purpose", "Destination port", "Message", "Internal notes", "Email sent"];
  const lines = docs.map((d) => {
    const e = asRecord(d);
    return [
      date.format(new Date(e.createdAt)),
      e.status,
      e.name,
      e.company,
      e.email,
      e.phone,
      e.country,
      e.productName,
      e.quantity === null ? "" : String(e.quantity),
      e.quantityUnit ? UNIT_LABELS[e.quantityUnit] : "",
      e.purpose ? PURPOSE_LABELS[e.purpose] : "",
      e.destinationPort,
      e.message,
      e.notes,
      e.emailFailed ? "no" : "yes",
    ];
  });
  // The BOM makes Excel read the file as UTF-8.
  return "﻿" + [header, ...lines].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
