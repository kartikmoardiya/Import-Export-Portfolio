// Values still set to "TODO-REPLACE" are placeholders (see docs/company-details.md).
// The admin panel flags them; the public site must never show them.

export const PLACEHOLDER_PREFIX = "TODO-REPLACE";

export function isPlaceholder(value: unknown): boolean {
  return typeof value === "string" && value.trim().startsWith(PLACEHOLDER_PREFIX);
}

/** The value, or "" when it is empty or a placeholder. Use for anything shown publicly. */
export function publicValue(value: unknown): string {
  return typeof value === "string" && !isPlaceholder(value) ? value.trim() : "";
}
