// Every editable field of the SiteSettings document, in the order shown in admin.
// Top-level fields live on the document; the rest are stored inside `extra`.

export type SettingsFieldKind = "text" | "email" | "url" | "textarea";

export type SettingsField = {
  key: string;
  label: string;
  kind: SettingsFieldKind;
  hint?: string;
  /** true = a top-level document field, false = stored in `extra`. */
  top: boolean;
};

export type SettingsGroup = { title: string; fields: SettingsField[] };

const top = (key: string, label: string, kind: SettingsFieldKind = "text", hint?: string): SettingsField => ({
  key,
  label,
  kind,
  hint,
  top: true,
});
const extra = (key: string, label: string, kind: SettingsFieldKind = "text", hint?: string): SettingsField => ({
  key,
  label,
  kind,
  hint,
  top: false,
});

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    title: "Company",
    fields: [
      extra("legalName", "Legal company name"),
      extra("tagline", "Tagline"),
      extra("contactPerson", "Contact person"),
      extra("yearEstablished", "Year established"),
    ],
  },
  {
    title: "Contact",
    fields: [
      top("phone", "Phone"),
      top("whatsapp", "WhatsApp number", "text", "With country code, e.g. +91..."),
      top("email", "Email (enquiries go here)", "email"),
      top("address", "Full address", "textarea"),
      extra("mapsLink", "Google Maps link", "url"),
    ],
  },
  {
    title: "Registrations and certificates",
    fields: [
      top("gstNo", "GST number"),
      top("iecNo", "IEC number"),
      extra("certificates", "Certificates", "textarea", "APEDA, FSSAI, Spices Board, ..."),
    ],
  },
  {
    title: "Export details",
    fields: [
      extra("markets", "Markets / countries", "textarea"),
      extra("ports", "Ports we ship from"),
      extra("packingMoq", "Packing sizes and MOQ", "textarea"),
    ],
  },
  {
    title: "Homepage banner",
    fields: [
      extra("bannerHeading", "Banner heading"),
      extra("bannerText", "Banner text", "textarea"),
    ],
  },
  {
    title: "Social links",
    fields: [
      extra("facebook", "Facebook", "url"),
      extra("instagram", "Instagram", "url"),
      extra("linkedin", "LinkedIn", "url"),
      extra("youtube", "YouTube", "url"),
      extra("twitter", "X / Twitter", "url"),
    ],
  },
];

export const ALL_SETTINGS_FIELDS = SETTINGS_GROUPS.flatMap((g) => g.fields);
export const TOP_LEVEL_KEYS = ALL_SETTINGS_FIELDS.filter((f) => f.top).map((f) => f.key);
export const EXTRA_KEYS = ALL_SETTINGS_FIELDS.filter((f) => !f.top).map((f) => f.key);

/** Flat map of every field key to its current string value. */
export type SettingsValues = Record<string, string>;
