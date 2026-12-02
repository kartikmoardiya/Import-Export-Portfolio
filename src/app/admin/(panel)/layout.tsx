import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminUser } from "@/components/admin/AdminUser";

export const metadata: Metadata = {
  title: "Admin | Jay Dwarkesh",
  robots: { index: false, follow: false },
};

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell
      sidebarFooter={
        <Suspense fallback={null}>
          <AdminUser />
        </Suspense>
      }
    >
      <Suspense fallback={<p className="text-stone-500">Loading…</p>}>{children}</Suspense>
    </AdminShell>
  );
}
