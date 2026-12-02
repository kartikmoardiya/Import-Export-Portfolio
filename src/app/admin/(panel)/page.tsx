import { requireAdmin } from "@/lib/auth-guard";
import { getDashboardCounts } from "@/lib/queries";
import { StatCard } from "@/components/admin/StatCard";

export default async function AdminDashboardPage() {
  await requireAdmin();
  const counts = await getDashboardCounts();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-stone-900">Dashboard</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Categories" value={counts.categories} href="/admin/categories" />
        <StatCard label="Products" value={counts.products} href="/admin/products" />
        <StatCard label="New enquiries" value={counts.newEnquiries} href="/admin/enquiries" />
      </div>
    </div>
  );
}
