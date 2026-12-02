"use client";

import type { useSlug } from "./useSlug";
import { Field, inputCls } from "./ui";

type SlugState = ReturnType<typeof useSlug>;

const STATUS_TEXT: Record<SlugState["status"], string> = {
  idle: "",
  checking: "Checking…",
  available: "✓ Available",
  taken: "✗ Already in use",
  invalid: "Use lowercase letters, numbers and hyphens only",
};

export function SlugField({ state, id, error }: { state: SlugState; id: string; error?: string }) {
  const tone =
    state.status === "available" ? "text-emerald-700" : state.status === "taken" || state.status === "invalid" ? "text-red-600" : "text-stone-500";
  return (
    <Field
      label="URL slug"
      htmlFor={id}
      error={error}
      hint={
        <span className="flex flex-wrap items-center gap-x-3">
          <span className={tone}>{STATUS_TEXT[state.status] || "Made from the name. You can edit it."}</span>
          {state.isManual ? (
            <button type="button" onClick={state.resetFromName} className="underline">
              Use name instead
            </button>
          ) : null}
        </span>
      }
    >
      <input
        id={id}
        className={inputCls}
        value={state.slug}
        onChange={(e) => state.setSlug(e.target.value)}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
    </Field>
  );
}
