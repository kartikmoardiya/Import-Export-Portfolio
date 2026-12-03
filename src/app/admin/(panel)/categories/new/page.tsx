import { CategoryForm } from "@/components/admin/CategoryForm";
import { PageHeader } from "@/components/admin/ui";
import { listCategoryOptions } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

export default async function NewCategoryPage() {
  await requireAdmin();
  const parentOptions = await listCategoryOptions();

  return (
    <div>
      <PageHeader title="Add category" />
      <CategoryForm
        initial={{ id: null, name: "", slug: "", parentId: "", description: "", image: null, isActive: true }}
        parentOptions={parentOptions}
      />
    </div>
  );
}
