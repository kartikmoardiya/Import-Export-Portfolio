// Order fields shared by products and enquiries. Client-safe (no server-only imports).

export const QUANTITY_UNITS = ["kg", "ton", "container_20ft", "container_40ft"] as const;
export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export const UNIT_LABELS: Record<QuantityUnit, string> = {
  kg: "kg",
  ton: "ton",
  container_20ft: "20ft container",
  container_40ft: "40ft container",
};

export type Moq = { value: number; unit: QuantityUnit };

/** "500 kg", "2 tons", "1 x 20ft container". */
export function formatQuantity(value: number, unit: QuantityUnit): string {
  const n = value.toLocaleString("en-US", { maximumFractionDigits: 3 });
  if (unit === "kg") return `${n} kg`;
  if (unit === "ton") return `${n} ${value === 1 ? "ton" : "tons"}`;
  return `${n} x ${UNIT_LABELS[unit]}${value === 1 ? "" : "s"}`;
}

const MOQ_LABEL = /^\s*(moq|minimum order( quantity)?)\s*$/i;
const PACKAGING_LABEL = /^\s*(packaging|packing)( type)?\s*$/i;

export const isMoqSpecLabel = (label: string) => MOQ_LABEL.test(label);
export const isPackagingSpecLabel = (label: string) => PACKAGING_LABEL.test(label);

/**
 * Reads a spec value such as "500 kg", "5 MT" or "1 x 20ft container" as an MOQ.
 * The whole text must be understood; anything else returns null so no detail is lost.
 */
export function parseMoq(text: string): Moq | null {
  const t = text.trim().toLowerCase().replace(/,(?=\d{3}\b)/g, "");

  const container = /^(?:(\d+)\s*(?:x|×|\*)?\s*)?\b(20|40)\s*(?:ft|feet|foot|')\.?(?:\s*(?:container|fcl)s?)?$/.exec(t);
  if (container) {
    const value = Number(container[1] ?? 1);
    return value > 0 ? { value, unit: container[2] === "20" ? "container_20ft" : "container_40ft" } : null;
  }

  const weight = /^(\d+(?:\.\d+)?)\s*(kgs?|kilograms?|tons?|tonnes?|mt|metric tons?)\.?$/.exec(t);
  if (weight) {
    const value = Number(weight[1]);
    return value > 0 ? { value, unit: weight[2].startsWith("k") ? "kg" : "ton" } : null;
  }
  return null;
}
