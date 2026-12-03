import Link from "next/link";
import { requireAdmin } from "@/lib/auth-guard";
import { countUnsentEmails } from "@/lib/enquiries";
import { getDashboardCounts } from "@/lib/queries";
import { StatCard } from "@/components/admin/StatCard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

export default async function AdminDashboardPage() {
  await requireAdmin();
  const [counts, unsent] = await Promise.all([getDashboardCounts(), countUnsentEmails()]);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-stone-900">Dashboard</h1>
      {unsent > 0 ? (
        <div role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">
            {unsent} new enquir{unsent === 1 ? "y was" : "ies were"} saved but not emailed to you.
          </p>
          <Link href="/admin/enquiries?email=failed&status=new" className="mt-1 inline-block underline">
            Open {unsent === 1 ? "it" : "them"} and check the email settings
          </Link>
        </div>
      ) : null}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Categories" value={counts.categories} href="/admin/categories" />
        <StatCard label="Products" value={counts.products} href="/admin/products" />
        <StatCard label="New enquiries" value={counts.newEnquiries} href="/admin/enquiries?status=new" />
      </div>
    </div>
  );
}
