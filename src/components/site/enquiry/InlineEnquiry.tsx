"use client";

import { EnquiryForm } from "./EnquiryForm";
import type { ProductOption } from "./EnquiryProvider";

/** The form placed inside a page, in a card. */
export function InlineEnquiry({ product, title }: { product?: ProductOption; title?: string }) {
  return (
    <div className="rounded-[24px] border border-hairline bg-paper p-6 sm:p-8">
      <EnquiryForm title={title} lockedProduct={product} />
    </div>
  );
}
