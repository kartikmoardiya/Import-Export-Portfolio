import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Key of the one and only settings document. */
export const SITE_SETTINGS_KEY = "site";

const siteSettingsSchema = new Schema(
  {
    // Fixed unique key so that there can only ever be one settings document.
    key: { type: String, default: SITE_SETTINGS_KEY, unique: true, immutable: true },
    phone: { type: String, default: "", trim: true },
    whatsapp: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    gstNo: { type: String, default: "", trim: true },
    iecNo: { type: String, default: "", trim: true },
    extra: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

export type SiteSettingsDoc = InferSchemaType<typeof siteSettingsSchema>;

export const SiteSettings: Model<SiteSettingsDoc> =
  (models.SiteSettings as Model<SiteSettingsDoc>) ||
  model<SiteSettingsDoc>("SiteSettings", siteSettingsSchema);
