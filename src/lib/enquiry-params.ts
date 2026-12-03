// The filter query string shared by the admin list page and the CSV export.

export const ENQUIRY_FILTER_KEYS = ["q", "status", "product", "from", "to", "email"] as const;

export type EnquiryFilterValues = Record<(typeof ENQUIRY_FILTER_KEYS)[number], string>;

export function readEnquiryFilters(get: (key: string) => string | string[] | null | undefined): EnquiryFilterValues {
  return Object.fromEntries(
    ENQUIRY_FILTER_KEYS.map((key) => {
      const v = get(key);
      return [key, (Array.isArray(v) ? v[0] : v) ?? ""];
    }),
  ) as EnquiryFilterValues;
}

export function enquiryQueryString(filters: EnquiryFilterValues, page = 1): string {
  const params = new URLSearchParams();
  for (const key of ENQUIRY_FILTER_KEYS) if (filters[key]) params.set(key, filters[key]);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
