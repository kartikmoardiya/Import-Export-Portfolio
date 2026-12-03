import { z } from "zod";
import { COUNTRY_NAMES } from "@/lib/countries";
import { PURPOSES } from "@/lib/enquiry-text";
import { isPlaceholder } from "@/lib/placeholder";
import { QUANTITY_UNITS } from "@/lib/product-fields";
import { ALL_SETTINGS_FIELDS, type SettingsField } from "@/lib/settings-fields";

// Shared input schemas. Used by server actions, API routes and scripts, and
// safe to import in client components for form validation.

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/** Empty strings from HTML forms become undefined. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v === "" ? undefined : v));

/** Accepts true/false, "true"/"false", "on" (checkbox) and "1"/"0". */
const formBoolean = (defaultValue: boolean) =>
  z.preprocess(
    (v) => (v === undefined || v === null || v === "" ? undefined : v === true || v === "true" || v === "on" || v === "1"),
    z.boolean().default(defaultValue),
  );

export const imageInputSchema = z.object({
  url: z.url().refine((u) => u.startsWith("https://res.cloudinary.com/"), "Image must be hosted on Cloudinary"),
  publicId: z.string().trim().min(1),
});

export const specInputSchema = z.object({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(300),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.optional(),
  parent: objectIdSchema.nullable().optional(),
  description: optionalText(2000),
  image: imageInputSchema.nullable().optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: formBoolean(true),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export const moqInputSchema = z.object({
  value: z.coerce.number({ error: "Enter the MOQ as a number" }).positive("MOQ must be more than 0").max(1_000_000_000),
  unit: z.enum(QUANTITY_UNITS, { error: "Choose an MOQ unit" }),
});

const packSizesSchema = z
  .array(z.string().trim().min(1).max(40, "Each pack size can be at most 40 characters"))
  .max(20, "At most 20 pack sizes")
  .default([])
  .transform((list) => [...new Set(list)]);

export const productInputSchema = z.object({
  category: objectIdSchema,
  name: z.string().trim().min(2).max(160),
  slug: slugSchema.optional(),
  shortDescription: optionalText(300),
  description: optionalText(10_000),
  specs: z.array(specInputSchema).max(50).default([]),
  images: z.array(imageInputSchema).max(20).default([]),
  isFeatured: formBoolean(false),
  isActive: formBoolean(true),
  sortOrder: z.coerce.number().int().default(0),
  seoTitle: optionalText(70),
  seoDescription: optionalText(170),
  moq: moqInputSchema.nullable().optional(),
  packSizes: packSizesSchema,
  packagingType: optionalText(300),
});
export type ProductInput = z.infer<typeof productInputSchema>;

export const enquiryStatusSchema = z.enum(["new", "replied", "closed"]);

const requiredText = (min: number, max: number, message: string) =>
  z.string({ error: message }).trim().min(min, message).max(max, `Use at most ${max} characters`);

/** Public enquiry form. Used in the browser and again on the server. */
export const enquiryInputSchema = z.object({
  product: z.preprocess((v) => (v === "" ? null : v), objectIdSchema.nullable().optional()),
  name: requiredText(2, 120, "Enter your name"),
  company: optionalText(160),
  email: z.string({ error: "Enter your email address" }).trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address")),
  phoneCode: z.string({ error: "Enter the country code" }).trim().regex(/^\+\d{1,4}$/, "Enter the country code, e.g. +91"),
  phone: requiredText(1, 30, "Enter your phone number").refine((v) => {
    const digits = v.replace(/\D/g, "").length;
    return /^[\d\s().-]+$/.test(v) && digits >= 5 && digits <= 15;
  }, "Enter a valid phone number (digits only)"),
  country: z.string({ error: "Choose your country" }).refine((v) => COUNTRY_NAMES.has(v), "Choose your country"),
  quantity: z.coerce
    .number({ error: "Enter the quantity as a number" })
    .positive("Enter the quantity (more than 0)")
    .max(1_000_000_000, "That quantity is too large"),
  quantityUnit: z.enum(QUANTITY_UNITS, { error: "Choose a unit" }),
  purpose: z.preprocess((v) => (v === "" ? undefined : v), z.enum(PURPOSES, { error: "Choose a purpose" }).optional()),
  destinationPort: optionalText(120),
  message: optionalText(5000),
});
export type EnquiryInput = z.infer<typeof enquiryInputSchema>;

export const enquiryNotesSchema = z.string().trim().max(5000, "Notes can be at most 5000 characters");

/** First error message per field, keyed by field name. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** One settings field: trimmed text; email/url fields must be valid unless empty or a TODO-REPLACE placeholder. */
function settingsFieldSchema(field: SettingsField) {
  const max = field.kind === "textarea" ? 1000 : 300;
  const message =
    field.kind === "email" ? "Enter a valid email address" : "Enter a full link starting with http:// or https://";
  return z
    .string()
    .trim()
    .max(max)
    .refine((v) => {
      if (v === "" || isPlaceholder(v)) return true;
      if (field.kind === "email") return z.email().safeParse(v).success;
      if (field.kind === "url") return /^https?:\/\/\S+$/i.test(v);
      return true;
    }, message)
    .default("");
}

/** Every settings field as a flat key -> string map (see settings-fields.ts). */
export const siteSettingsInputSchema = z.object(
  Object.fromEntries(ALL_SETTINGS_FIELDS.map((f) => [f.key, settingsFieldSchema(f)])),
);
export type SiteSettingsInput = z.infer<typeof siteSettingsInputSchema>;

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const adminCreateSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  name: z.string().trim().min(1).max(120).default("Admin"),
});
export type AdminCreateInput = z.infer<typeof adminCreateSchema>;
