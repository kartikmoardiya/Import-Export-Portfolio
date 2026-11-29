import type { Metadata } from "next";
import { Suspense } from "react";
import { Sidebar } from "@/components/admin/Sidebar";
import { AdminUser } from "@/components/admin/AdminUser";

export const metadata: Metadata = {
  title: "Admin | Jay Dwarkesh",
  robots: { index: false, follow: false },
};

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-stone-50">
      <aside className="flex w-56 shrink-0 flex-col justify-between bg-stone-900 p-4">
        <div>
          <p className="mb-6 px-3 text-lg font-semibold text-white">Jay Dwarkesh Admin</p>
          <Sidebar />
        </div>
        <Suspense fallback={null}>
          <AdminUser />
        </Suspense>
      </aside>
      <main className="flex-1 p-8">
        <Suspense fallback={<p className="text-stone-500">Loading…</p>}>{children}</Suspense>
      </main>
    </div>
  );
}
