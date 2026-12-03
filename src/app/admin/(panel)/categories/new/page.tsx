import { CategoryForm } from "@/components/admin/CategoryForm";
import { PageHeader } from "@/components/admin/ui";
import { listCategoryOptions } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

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
