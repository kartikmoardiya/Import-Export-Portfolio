import Link from "next/link";
import { CategoriesTable } from "@/components/admin/CategoriesTable";
import { PageHeader, btnPrimary } from "@/components/admin/ui";
import { listCategoryRows } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const rows = await listCategoryRows();

  return (
    <div>
      <PageHeader title="Categories">
        <Link href="/admin/categories/new" className={btnPrimary}>
          + Add category
        </Link>
      </PageHeader>
      <p className="mb-4 text-sm text-stone-600">
        Use the arrows to change the order inside a group (top-level categories, or the sub-categories of one parent).
      </p>
      <CategoriesTable rows={rows} />
    </div>
  );
}
