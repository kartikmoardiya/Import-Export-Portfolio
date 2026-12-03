import type { NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/auth-guard";
import { enquiriesCsv } from "@/lib/enquiries";
import { readEnquiryFilters } from "@/lib/enquiry-params";

export async function GET(request: NextRequest) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const csv = await enquiriesCsv(readEnquiryFilters((k) => request.nextUrl.searchParams.get(k)));
  const today = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="enquiries-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
