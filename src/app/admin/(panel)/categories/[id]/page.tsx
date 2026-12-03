import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { PageHeader } from "@/components/admin/ui";
import { getCategoryForm, listCategoryOptions } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const category = await getCategoryForm(id);
  if (!category) notFound();
  // The category itself and its sub-categories are left out, so a loop cannot be chosen.
  const parentOptions = await listCategoryOptions(id);

  return (
    <div>
      <PageHeader title={`Edit: ${category.name}`} />
      <CategoryForm initial={category} parentOptions={parentOptions} />
    </div>
  );
}
