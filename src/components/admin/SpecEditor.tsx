"use client";

import { useRef } from "react";
import type { SpecDTO } from "@/lib/catalog-types";
import { btnSecondary, btnSmall, inputCls } from "./ui";

export const QUICK_SPEC_LABELS = ["Size", "Grade", "Shelf Life", "Packaging", "Moisture", "Color", "Origin", "MOQ"] as const;

/** Label + value rows: add, remove, reorder, with one-tap buttons for the common labels. */
export function SpecEditor({ specs, onChange }: { specs: SpecDTO[]; onChange: (next: SpecDTO[]) => void }) {
  const valueInputs = useRef<(HTMLInputElement | null)[]>([]);

  function update(i: number, patch: Partial<SpecDTO>) {
    onChange(specs.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= specs.length) return;
    const next = [...specs];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  }
  function add(label = "") {
    onChange([...specs, { label, value: "" }]);
    // Focus the right box once the row exists.
    setTimeout(() => {
      const el = label ? valueInputs.current[specs.length] : document.getElementById(`spec-label-${specs.length}`);
      (el as HTMLInputElement | null)?.focus();
    }, 0);
  }

  const used = new Set(specs.map((s) => s.label.trim().toLowerCase()));

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" aria-label="Quick add">
        {QUICK_SPEC_LABELS.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => add(label)}
            className={`min-h-9 rounded-full border px-3 text-sm ${
              used.has(label.toLowerCase()) ? "border-stone-200 bg-stone-50 text-stone-400" : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
            }`}
          >
            + {label}
          </button>
        ))}
      </div>

      {specs.length === 0 ? <p className="mb-3 text-sm text-stone-500">No specifications yet. Tap a button above or add a row.</p> : null}

      <ul className="space-y-3">
        {specs.map((spec, i) => (
          <li key={i} className="rounded-lg border border-stone-200 bg-stone-50 p-3 sm:flex sm:items-center sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0">
            <div className="grid flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <input
                id={`spec-label-${i}`}
                className={inputCls}
                placeholder="Label (e.g. Size)"
                value={spec.label}
                maxLength={80}
                onChange={(e) => update(i, { label: e.target.value })}
                aria-label={`Specification ${i + 1} label`}
              />
              <input
                ref={(el) => {
                  valueInputs.current[i] = el;
                }}
                className={inputCls}
                placeholder="Value (e.g. 1-3 mm)"
                value={spec.value}
                maxLength={300}
                onChange={(e) => update(i, { value: e.target.value })}
                aria-label={`Specification ${i + 1} value`}
              />
            </div>
            <div className="mt-2 flex gap-1 sm:mt-0">
              <button type="button" className={btnSmall} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up">
                ↑
              </button>
              <button type="button" className={btnSmall} onClick={() => move(i, i + 1)} disabled={i === specs.length - 1} aria-label="Move down">
                ↓
              </button>
              <button type="button" className={`${btnSmall} text-red-700`} onClick={() => onChange(specs.filter((_, idx) => idx !== i))} aria-label="Remove row">
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>

      <button type="button" className={`${btnSecondary} mt-3`} onClick={() => add()}>
        + Add row
      </button>
    </div>
  );
}
