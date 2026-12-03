"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCategoryAction, moveCategoryAction, setCategoryActiveAction } from "@/lib/actions/catalog";
import type { CategoryRow } from "@/lib/catalog-types";
import { CloudImage } from "./CloudImage";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./Toast";
import { Badge, btnDangerOutline, btnSecondary, btnSmall } from "./ui";

export function CategoriesTable({ rows }: { rows: CategoryRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<CategoryRow | null>(null);
  const [, startTransition] = useTransition();

  function run(id: string, task: () => Promise<{ ok: boolean; message?: string; error?: string }>) {
    setBusyId(id);
    startTransition(async () => {
      const res = await task();
      if (res.ok) toast.success(res.message ?? "Done.");
      else toast.error(res.error ?? "Failed.");
      setBusyId(null);
      setToDelete(null);
      router.refresh();
    });
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
        No categories yet.{" "}
        <Link href="/admin/categories/new" className="font-medium text-amber-700 underline">
          Add the first one
        </Link>
        .
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-stone-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500 md:table-header-group">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Parent</th>
              <th className="px-4 py-3 text-right">Products</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row) => {
              const busy = busyId === row.id;
              return (
                <tr key={row.id} className={`block p-4 md:table-row md:p-0 ${busy ? "opacity-60" : ""}`}>
                  <td className="block md:table-cell md:px-4 md:py-3">
                    <div className="flex items-center gap-3" style={{ paddingLeft: `${row.depth * 20}px` }}>
                      {row.imageUrl ? (
                        <CloudImage url={row.imageUrl} size={40} className="h-10 w-10 shrink-0 rounded" />
                      ) : (
                        <span className="h-10 w-10 shrink-0 rounded bg-stone-100" aria-hidden />
                      )}
                      <div className="min-w-0">
                        <Link href={`/admin/categories/${row.id}`} className="font-medium text-stone-900 hover:text-amber-700">
                          {row.depth > 0 ? "↳ " : ""}
                          {row.name}
                        </Link>
                        <p className="truncate text-xs text-stone-500">
                          /{row.slug}
                          <span className="md:hidden">
                            {row.parentName ? ` · in ${row.parentName}` : ""} · {row.productCount} product{row.productCount === 1 ? "" : "s"}
                          </span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 text-stone-600 md:table-cell">{row.parentName ?? "—"}</td>
                  <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{row.productCount}</td>
                  <td className="mt-3 block md:mt-0 md:table-cell md:px-4 md:py-3">
                    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        role="switch"
                        className="h-5 w-5 accent-amber-600"
                        checked={row.isActive}
                        disabled={busy}
                        onChange={(e) => run(row.id, () => setCategoryActiveAction(row.id, e.target.checked))}
                        aria-label={`${row.name} active`}
                      />
                      <span className="text-xs text-stone-600">{row.isActive ? "Active" : <Badge>Hidden</Badge>}</span>
                    </label>
                  </td>
                  <td className="mt-2 block md:mt-0 md:table-cell md:px-4 md:py-3">
                    <div className="flex items-center gap-1">
                      <button type="button" className={btnSmall} disabled={busy || !row.canMoveUp} onClick={() => run(row.id, () => moveCategoryAction(row.id, "up"))} aria-label={`Move ${row.name} up`}>
                        ↑
                      </button>
                      <button type="button" className={btnSmall} disabled={busy || !row.canMoveDown} onClick={() => run(row.id, () => moveCategoryAction(row.id, "down"))} aria-label={`Move ${row.name} down`}>
                        ↓
                      </button>
                      <span className="ml-1 text-xs tabular-nums text-stone-500">#{row.sortOrder}</span>
                    </div>
                  </td>
                  <td className="mt-3 block md:mt-0 md:table-cell md:px-4 md:py-3">
                    <div className="flex gap-2 md:justify-end">
                      <Link href={`/admin/categories/${row.id}`} className={btnSecondary}>
                        Edit
                      </Link>
                      <button type="button" className={btnDangerOutline} disabled={busy} onClick={() => setToDelete(row)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title={`Delete "${toDelete?.name ?? ""}"?`}
        busy={busyId !== null}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && run(toDelete.id, () => deleteCategoryAction(toDelete.id))}
      >
        {toDelete && (toDelete.productCount > 0 || toDelete.childCount > 0) ? (
          <p className="font-medium text-red-700">
            This category still has{" "}
            {[toDelete.productCount > 0 && `${toDelete.productCount} product${toDelete.productCount === 1 ? "" : "s"}`, toDelete.childCount > 0 && `${toDelete.childCount} sub-categor${toDelete.childCount === 1 ? "y" : "ies"}`]
              .filter(Boolean)
              .join(" and ")}
            , so it cannot be deleted. Move or delete them first.
          </p>
        ) : (
          <p>This cannot be undone. The category image will also be deleted.</p>
        )}
      </ConfirmDialog>
    </>
  );
}
