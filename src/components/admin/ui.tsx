import type { ReactNode } from "react";

// Shared admin styles. Inputs use text-base on phones (prevents iOS zoom-on-focus) and 44px-ish touch targets.

export const inputCls =
  "w-full min-h-11 rounded-md border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:bg-stone-100 sm:min-h-10 sm:text-sm";

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10";
export const btnPrimary = `${btn} bg-amber-600 text-white hover:bg-amber-700`;
export const btnSecondary = `${btn} border border-stone-300 bg-white text-stone-800 hover:bg-stone-100`;
export const btnDanger = `${btn} bg-red-600 text-white hover:bg-red-700`;
export const btnDangerOutline = `${btn} border border-red-300 bg-white text-red-700 hover:bg-red-50`;
/** Small icon-ish button used in tables and editors. */
export const btnSmall =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-md border border-stone-300 bg-white px-2 text-sm text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40";

export const cardCls = "rounded-lg border border-stone-200 bg-white p-4 sm:p-6";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-stone-800">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-stone-500">{hint}</p> : null}
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type BadgeTone = "green" | "gray" | "amber" | "red";
const TONES: Record<BadgeTone, string> = {
  green: "bg-emerald-100 text-emerald-800",
  gray: "bg-stone-100 text-stone-600",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-800",
};

export function Badge({ tone = "gray", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold text-stone-900 sm:text-2xl">{title}</h1>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}
