import { PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSettingsValues } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

export default async function AdminSettingsPage() {
  await requireAdmin();
  const values = await getSettingsValues();

  return (
    <div>
      <PageHeader title="Settings" />
      <SettingsForm initial={values} />
    </div>
  );
}
