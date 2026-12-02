import { PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSettingsValues } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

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
