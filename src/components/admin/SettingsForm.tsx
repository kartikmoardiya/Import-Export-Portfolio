"use client";

import { useState, useTransition } from "react";
import { saveSettingsAction } from "@/lib/actions/catalog";
import { isPlaceholder } from "@/lib/placeholder";
import { SETTINGS_GROUPS, type SettingsValues } from "@/lib/settings-fields";
import { useToast } from "./Toast";
import { Badge, btnPrimary, cardCls, Field, inputCls } from "./ui";

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const toast = useToast();
  const [values, setValues] = useState<SettingsValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const placeholderCount = Object.values(values).filter(isPlaceholder).length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveSettingsAction(values);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      setErrors({});
      toast.success(res.message);
    });
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-5">
      {placeholderCount > 0 ? (
        <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{placeholderCount}</strong> field{placeholderCount === 1 ? " is" : "s are"} still set to a <code>TODO-REPLACE</code> placeholder.
          Placeholders are hidden on the public website until you replace them with real details.
        </div>
      ) : null}

      {SETTINGS_GROUPS.map((group) => (
        <section key={group.title} className={cardCls}>
          <h2 className="mb-4 text-base font-semibold text-stone-900">{group.title}</h2>
          <div className="space-y-5">
            {group.fields.map((f) => {
              const id = `set-${f.key}`;
              const value = values[f.key] ?? "";
              const placeholder = isPlaceholder(value);
              const common = {
                id,
                value,
                onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [f.key]: e.target.value })),
                className: `${inputCls} ${placeholder ? "border-amber-400 bg-amber-50" : ""}`,
              };
              return (
                <Field
                  key={f.key}
                  htmlFor={id}
                  error={errors[f.key]}
                  hint={f.hint}
                  label={f.label}
                >
                  {placeholder ? (
                    <div className="mb-1">
                      <Badge tone="amber">⚠ Placeholder: hidden on the public site</Badge>
                    </div>
                  ) : null}
                  {f.kind === "textarea" ? (
                    <textarea {...common} rows={3} maxLength={1000} />
                  ) : (
                    // type="text": a browser email/url input would refuse the "TODO-REPLACE" placeholder on submit.
                    <input {...common} type="text" inputMode={f.kind === "email" ? "email" : f.kind === "url" ? "url" : undefined} autoCapitalize="none" maxLength={300} />
                  )}
                </Field>
              );
            })}
          </div>
        </section>
      ))}

      <div className="sticky bottom-0 -mx-4 border-t border-stone-200 bg-stone-50/95 p-4 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:text-right">
        <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}
