import { requireAdmin } from "@/lib/auth-guard";

/** Temporary admin page body until the real screen is built. */
export async function PlaceholderPage({ title, note }: { title: string; note: string }) {
  await requireAdmin();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-stone-900">{title}</h1>
      <p className="mt-2 text-stone-600">{note}</p>
    </div>
  );
}
