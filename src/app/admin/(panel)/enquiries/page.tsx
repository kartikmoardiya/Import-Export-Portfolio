import Form from "next/form";
import Link from "next/link";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge, PageHeader, btnPrimary, btnSecondary, inputCls } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth-guard";
import { listEnquiries, listEnquiryProducts } from "@/lib/enquiries";
import { enquiryQueryString, readEnquiryFilters } from "@/lib/enquiry-params";
import { formatQuantity } from "@/lib/product-fields";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AdminEnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  await requireAdmin();
  const sp = await searchParams;
  const filters = readEnquiryFilters((k) => sp[k]);
  const page = Number.parseInt(String(sp.page ?? ""), 10) || 1;
  const [list, products] = await Promise.all([listEnquiries({ ...filters, page }), listEnquiryProducts()]);
  const hasFilters = Object.values(filters).some(Boolean);
  const href = (p: number) => `/admin/enquiries${enquiryQueryString(filters, p)}`;

  return (
    <div>
      <PageHeader title="Enquiries">
        <a href={`/api/admin/enquiries/export${enquiryQueryString(filters)}`} className={btnSecondary}>
          Export CSV
        </a>
      </PageHeader>

      <Form key={enquiryQueryString(filters)} action="/admin/enquiries" className="mb-4 grid gap-2 rounded-lg border border-stone-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-3">
        <input name="q" defaultValue={filters.q} placeholder="Search name, email or company…" className={inputCls} aria-label="Search" />
        <select name="status" defaultValue={filters.status} className={inputCls} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="new">New</option>
          <option value="replied">Replied</option>
          <option value="closed">Closed</option>
        </select>
        <select name="product" defaultValue={filters.product} className={inputCls} aria-label="Filter by product">
          <option value="">All products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          From
          <input type="date" name="from" defaultValue={filters.from} className={inputCls} />
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          To
          <input type="date" name="to" defaultValue={filters.to} className={inputCls} />
        </label>
        {filters.email ? <input type="hidden" name="email" value={filters.email} /> : null}
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary}>
            Filter
          </button>
          {hasFilters ? (
            <Link href="/admin/enquiries" className={btnSecondary}>
              Clear
            </Link>
          ) : null}
        </div>
      </Form>

      {filters.email === "failed" ? <p className="mb-3 text-sm font-medium text-red-700">Showing only enquiries whose email notification was not sent.</p> : null}

      {list.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
          {hasFilters ? "No enquiries match these filters." : "No enquiries yet."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                {["Date", "Name", "Company", "Country", "Product", "Quantity", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {list.rows.map((e) => (
                <tr key={e.id} className="hover:bg-stone-50">
                  <td className="whitespace-nowrap px-4 py-3 text-stone-600">{dateFmt.format(new Date(e.createdAt))}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/enquiries/${e.id}`} className="font-medium text-stone-900 underline decoration-amber-300 underline-offset-4 hover:text-amber-700">
                      {e.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{e.company || "—"}</td>
                  <td className="px-4 py-3 text-stone-600">{e.country || "—"}</td>
                  <td className="px-4 py-3 text-stone-600">{e.productName || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                    {e.quantity !== null && e.quantityUnit ? formatQuantity(e.quantity, e.quantityUnit) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={e.status} />
                      {e.emailFailed ? <Badge tone="red">Email not sent</Badge> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm text-stone-600">
        <p>
          {list.total} enquir{list.total === 1 ? "y" : "ies"} · page {list.page} of {list.pages}
        </p>
        <div className="flex gap-2">
          {list.page > 1 ? (
            <Link href={href(list.page - 1)} className={btnSecondary}>
              ← Previous
            </Link>
          ) : null}
          {list.page < list.pages ? (
            <Link href={href(list.page + 1)} className={btnSecondary}>
              Next →
            </Link>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
