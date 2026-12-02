import { z } from "zod";
import { isPlaceholder } from "@/lib/placeholder";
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
});
export type ProductInput = z.infer<typeof productInputSchema>;

export const enquiryStatusSchema = z.enum(["new", "replied", "closed"]);

export const enquiryInputSchema = z.object({
  product: objectIdSchema.nullable().optional(),
  name: z.string().trim().min(2).max(120),
  company: optionalText(160),
  email: z.email().trim().toLowerCase(),
  phone: optionalText(40),
  country: optionalText(80),
  quantity: optionalText(80),
  message: optionalText(5000),
});
export type EnquiryInput = z.infer<typeof enquiryInputSchema>;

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
