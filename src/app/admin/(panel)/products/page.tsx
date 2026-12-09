import Form from "next/form";
import Link from "next/link";
import { CloudImage } from "@/components/admin/CloudImage";
import { ProductRowActions } from "@/components/admin/ProductRowActions";
import { Badge, PageHeader, btnPrimary, btnSecondary, inputCls } from "@/components/admin/ui";
import { listCategoryOptions, listProducts } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = first(sp.q);
  const category = first(sp.category);
  const activeParam = first(sp.active);
  const active = activeParam === "yes" || activeParam === "no" ? activeParam : undefined;
  const requestedPage = Number.parseInt(first(sp.page), 10) || 1;

  const [list, categories] = await Promise.all([
    listProducts({ q, category: category || undefined, active, page: requestedPage }),
    listCategoryOptions(),
  ]);

  const hasFilters = Boolean(q || category || active);
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (active) params.set("active", active);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return `/admin/products${qs ? `?${qs}` : ""}`;
  };

  return (
    <div>
      <PageHeader title="Products">
        <Link href="/admin/products/new" className={btnPrimary}>
          + Add product
        </Link>
      </PageHeader>

      <Form action="/admin/products" className="mb-4 grid gap-2 rounded-lg border border-stone-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1fr_auto]">
        <input name="q" defaultValue={q} placeholder="Search by name…" className={inputCls} aria-label="Search by name" />
        <select name="category" defaultValue={category} className={inputCls} aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select name="active" defaultValue={active ?? ""} className={inputCls} aria-label="Filter by active">
          <option value="">Active and hidden</option>
          <option value="yes">Active only</option>
          <option value="no">Hidden only</option>
        </select>
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary}>
            Filter
          </button>
          {hasFilters ? (
            <Link href="/admin/products" className={btnSecondary}>
              Clear
            </Link>
          ) : null}
        </div>
      </Form>

      {list.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
          {hasFilters ? "No products match these filters." : "No products yet."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-stone-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="hidden border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500 md:table-header-group">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {list.rows.map((p) => (
                <tr key={p.id} className="block p-4 md:table-row md:p-0">
                  <td className="block md:table-cell md:px-4 md:py-3">
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <CloudImage url={p.imageUrl} size={48} className="h-12 w-12 shrink-0 rounded" />
                      ) : (
                        <span className="h-12 w-12 shrink-0 rounded bg-stone-100" aria-hidden />
                      )}
                      <div className="min-w-0">
                        <Link href={`/admin/products/${p.id}`} className="font-medium text-stone-900 hover:text-amber-700">
                          {p.name}
                        </Link>
                        <p className="text-xs text-stone-500 md:hidden">{p.categoryLabel}</p>
                        <p className="mt-1 flex flex-wrap gap-1 md:hidden">
                          {p.isActive ? <Badge tone="green">Active</Badge> : <Badge>Hidden</Badge>}
                          {p.isFeatured ? <Badge tone="amber">Featured</Badge> : null}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 text-stone-600 md:table-cell">{p.categoryLabel}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{p.isFeatured ? <Badge tone="amber">Featured</Badge> : "—"}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{p.isActive ? <Badge tone="green">Active</Badge> : <Badge>Hidden</Badge>}</td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-stone-600 md:table-cell">{dateFmt.format(new Date(p.updatedAt))}</td>
                  <td className="mt-3 block md:mt-0 md:table-cell md:px-4 md:py-3">
                    <ProductRowActions id={p.id} name={p.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm text-stone-600">
        <p>
          {list.total} product{list.total === 1 ? "" : "s"} · page {list.page} of {list.pages}
        </p>
        <div className="flex gap-2">
          {list.page > 1 ? (
            <Link href={pageHref(list.page - 1)} className={btnSecondary}>
              ← Previous
            </Link>
          ) : null}
          {list.page < list.pages ? (
            <Link href={pageHref(list.page + 1)} className={btnSecondary}>
              Next →
            </Link>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
