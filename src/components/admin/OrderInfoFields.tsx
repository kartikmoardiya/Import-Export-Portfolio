"use client";

import { useState } from "react";
import type { SpecDTO } from "@/lib/catalog-types";
import {
  QUANTITY_UNITS,
  UNIT_LABELS,
  isMoqSpecLabel,
  isPackagingSpecLabel,
  parseMoq,
  type QuantityUnit,
} from "@/lib/product-fields";
import { btnSecondary, btnSmall, Field, inputCls } from "./ui";

type Props = {
  moqValue: string;
  moqUnit: QuantityUnit;
  packSizes: string[];
  packagingType: string;
  specs: SpecDTO[];
  errors: Record<string, string>;
  onMoqValue: (v: string) => void;
  onMoqUnit: (v: QuantityUnit) => void;
  onPackSizes: (v: string[]) => void;
  onPackagingType: (v: string) => void;
  onSpecs: (v: SpecDTO[]) => void;
};

/** MOQ, pack sizes (chips) and packaging, plus a helper to move matching spec rows into these fields. */
export function OrderInfoFields(p: Props) {
  const [draft, setDraft] = useState("");

  function addSizes() {
    const added = draft.split(",").map((s) => s.trim()).filter(Boolean);
    if (added.length) p.onPackSizes([...new Set([...p.packSizes, ...added])]);
    setDraft("");
  }

  const movable = p.specs
    .map((spec, index) => ({ spec, index }))
    .filter(({ spec }) => spec.value.trim() && (isMoqSpecLabel(spec.label) || isPackagingSpecLabel(spec.label)));

  return (
    <>
      {movable.length > 0 ? (
        <ul className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3" aria-label="Spec rows that fit a field">
          {movable.map(({ spec, index }) => {
            const isMoq = isMoqSpecLabel(spec.label);
            const parsed = isMoq ? parseMoq(spec.value) : null;
            const filled = isMoq ? p.moqValue.trim() !== "" : p.packagingType.trim() !== "";
            const blocked = filled
              ? "The field is already filled. Clear it first to move this row."
              : isMoq && !parsed
                ? "Cannot read this as a number and unit. Type the MOQ below."
                : "";
            return (
              <li key={index} className="flex flex-wrap items-center justify-between gap-2 text-sm text-amber-950">
                <span>
                  Spec row <strong>{spec.label}</strong>: {spec.value}
                  {blocked ? <span className="block text-xs text-amber-800">{blocked}</span> : null}
                </span>
                {!blocked ? (
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() => {
                      if (parsed) {
                        p.onMoqValue(String(parsed.value));
                        p.onMoqUnit(parsed.unit);
                      } else {
                        p.onPackagingType(spec.value.trim());
                      }
                      p.onSpecs(p.specs.filter((_, i) => i !== index));
                    }}
                  >
                    Move to {isMoq ? "MOQ" : "Packaging"} field
                  </button>
                ) : null}
              </li>
            );
          })}
          <li className="text-xs text-amber-800">Nothing changes on the website until you save.</li>
        </ul>
      ) : null}

      <Field label="Minimum order quantity (MOQ)" htmlFor="p-moq" hint="Optional. Leave the number empty for no MOQ." error={p.errors.moq}>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
          <input id="p-moq" type="number" min="0" step="any" inputMode="decimal" className={inputCls} value={p.moqValue} onChange={(e) => p.onMoqValue(e.target.value)} />
          <select aria-label="MOQ unit" className={inputCls} value={p.moqUnit} onChange={(e) => p.onMoqUnit(e.target.value as QuantityUnit)}>
            {QUANTITY_UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u]}
              </option>
            ))}
          </select>
        </div>
      </Field>

      <Field label="Pack sizes" htmlFor="p-packs" hint="Type a size such as 25 kg, then press Enter or comma." error={p.errors.packSizes}>
        {p.packSizes.length > 0 ? (
          <ul className="mb-2 flex flex-wrap gap-2">
            {p.packSizes.map((size) => (
              <li key={size} className="flex items-center gap-1 rounded-full bg-amber-100 py-1 pl-3 pr-1 text-sm text-amber-900">
                {size}
                <button type="button" aria-label={`Remove ${size}`} className="grid size-6 place-items-center rounded-full hover:bg-amber-200" onClick={() => p.onPackSizes(p.packSizes.filter((s) => s !== size))}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex gap-2">
          <input
            id="p-packs"
            className={inputCls}
            value={draft}
            maxLength={40}
            placeholder="e.g. 25 kg"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addSizes();
              }
            }}
            // A size typed but not confirmed is still kept when the admin clicks Save.
            onBlur={addSizes}
          />
          <button type="button" className={btnSmall} onClick={addSizes}>
            Add
          </button>
        </div>
      </Field>

      <Field label="Packaging type" htmlFor="p-packaging" hint='For example "Poly bag in carton" or "Vacuum bag".' error={p.errors.packagingType}>
        <input id="p-packaging" className={inputCls} maxLength={300} value={p.packagingType} onChange={(e) => p.onPackagingType(e.target.value)} />
      </Field>
    </>
  );
}
