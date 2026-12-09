import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminUser } from "@/components/admin/AdminUser";

// The layout shows the signed-in admin (session read per request), so it cannot be
// part of an instant-navigation shell. Opt out of that check, like every admin page.
export const instant = false;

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
