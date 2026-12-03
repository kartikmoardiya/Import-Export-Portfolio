import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryControls } from "@/components/admin/EnquiryControls";
import { EnquiryDeleteButton } from "@/components/admin/EnquiryDeleteButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { PageHeader, btnPrimary, btnSecondary, cardCls } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth-guard";
import { getEnquiry } from "@/lib/enquiries";
import { PURPOSE_LABELS } from "@/lib/enquiry-text";
import { formatQuantity } from "@/lib/product-fields";
import { SITE_NAME, whatsappLink } from "@/lib/site";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function EnquiryDetailPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const e = await getEnquiry(id);
  if (!e) notFound();

  const about = e.productName || "your enquiry";
  const greeting = `Hello ${e.name}, thank you for your enquiry about ${e.productName || "our products"}. This is ${SITE_NAME}.`;
  const wa = whatsappLink(e.phone, greeting);
  const mail = `mailto:${encodeURIComponent(e.email).replace("%40", "@")}?subject=${encodeURIComponent(`${SITE_NAME}: ${about}`)}&body=${encodeURIComponent(`${greeting}\n\n`)}`;

  const rows: [string, string][] = [
    ["Received", dateFmt.format(new Date(e.createdAt))],
    ["Name", e.name],
    ["Company", e.company],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Country", e.country],
    ["Product", e.productName],
    ["Quantity", e.quantity !== null && e.quantityUnit ? formatQuantity(e.quantity, e.quantityUnit) : ""],
    ["Purpose", e.purpose ? PURPOSE_LABELS[e.purpose] : ""],
    ["Destination port", e.destinationPort],
    ["Message", e.message],
  ];

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title={`Enquiry from ${e.name}`}>
        <Link href="/admin/enquiries" className={btnSecondary}>
          ← All enquiries
        </Link>
      </PageHeader>

      {e.emailFailed ? (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          The email notification for this enquiry was not sent{e.emailError ? `: ${e.emailError}` : "."} The enquiry itself is saved.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {wa ? (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
            Reply on WhatsApp
          </a>
        ) : null}
        <a href={mail} className={btnSecondary}>
          Reply by email
        </a>
        <StatusBadge status={e.status} />
      </div>

      <dl className={`${cardCls} divide-y divide-stone-100`}>
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-2.5 sm:grid-cols-[11rem_1fr]">
            <dt className="text-sm text-stone-500">{label}</dt>
            <dd className="whitespace-pre-wrap break-words text-sm text-stone-900">{value || "—"}</dd>
          </div>
        ))}
      </dl>

      <EnquiryControls key={e.id} id={e.id} status={e.status} notes={e.notes} />

      <div className="flex justify-end">
        <EnquiryDeleteButton id={e.id} name={e.name} />
      </div>
    </div>
  );
}
