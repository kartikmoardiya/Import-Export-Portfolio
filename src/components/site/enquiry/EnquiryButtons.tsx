"use client";

import { useEffect, type ReactNode } from "react";
import { whatsappText } from "@/lib/enquiry-text";
import { whatsappLink } from "@/lib/site";
import { useEnquiry, type ProductOption } from "./EnquiryProvider";

export function QuoteButton({ className, children }: { className: string; children: ReactNode }) {
  const { openQuote } = useEnquiry();
  return (
    <button type="button" onClick={openQuote} className={className}>
      {children}
    </button>
  );
}

/** WhatsApp link whose text includes the product, quantity and unit the buyer has typed. */
export function WhatsAppLink({ number, product, className, children, label }: { number: string; product?: ProductOption; className: string; children: ReactNode; label?: string }) {
  const { products, pageProduct, draft } = useEnquiry();
  const name = product?.name ?? pageProduct?.name ?? products.find((p) => p.id === draft.product)?.name;
  const href = whatsappLink(number, whatsappText(name, draft.quantity, draft.quantityUnit));
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>
      {children}
    </a>
  );
}

/** Floating button; sits higher on phones where the product page has its bottom bar. */
export function FloatingWhatsApp({ number }: { number: string }) {
  const { pageProduct } = useEnquiry();
  return (
    <WhatsAppLink
      number={number}
      label="Chat with us on WhatsApp"
      className={`fixed right-5 z-40 grid size-14 place-items-center rounded-full bg-[#1c7c4a] text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)] transition-transform hover:scale-105 ${pageProduct ? "bottom-24 md:bottom-5" : "bottom-5"}`}
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden>
        <path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Zm4.9 13.1c-.2.6-1.200 1.100-1.700 1.200-.4.100-1 .1-1.600-.1-.4-.100-.9-.3-1.500-.6-2.700-1.200-4.400-3.900-4.500-4.100-.1-.2-1.100-1.400-1.100-2.700s.7-1.900.9-2.200c.2-.2.5-.3.700-.3h.5c.2 0 .4 0 .6.5l.8 1.900c.1.2.1.4 0 .5l-.4.6c-.1.1-.2.300-.1.5.500.8 1.100 1.500 1.9 2 .8.5 1.400.7 1.700.8.2.1.4.1.5-.1l.7-.9c.2-.2.4-.2.6-.1l1.700.8c.2.1.4.2.4.3.1.200.1.8-.1 1.300Z" />
      </svg>
    </WhatsAppLink>
  );
}

/**
 * Put on a product page: tells the provider which product is shown (locks it in the
 * quote window and WhatsApp texts) and shows the sticky "Request price" bar on phones.
 */
export function ProductPageEnquiry({ product }: { product: ProductOption }) {
  const { setPageProduct, openQuote } = useEnquiry();
  const { id, name } = product;
  useEffect(() => {
    setPageProduct({ id, name });
    return () => setPageProduct(null);
  }, [id, name, setPageProduct]);

  return (
    <>
      {/* Room so the bar never covers the end of the footer. */}
      <style>{"@media (max-width: 767px) { .site-root { padding-bottom: 5rem; } }"}</style>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-paper px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <button type="button" onClick={openQuote} className="flex h-12 w-full items-center justify-center rounded-full bg-plum font-bold text-white">
          Request price
        </button>
      </div>
    </>
  );
}
