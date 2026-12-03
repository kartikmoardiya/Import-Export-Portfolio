"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { QuantityUnit } from "@/lib/product-fields";
import { EnquiryForm } from "./EnquiryForm";

export type ProductOption = { id: string; name: string };

export type EnquiryDraft = {
  product: string;
  name: string;
  company: string;
  email: string;
  phoneCode: string;
  phone: string;
  country: string;
  quantity: string;
  quantityUnit: QuantityUnit;
  purpose: string;
  destinationPort: string;
  /** null until the buyer edits it: the form then shows the pre-filled sentence. */
  message: string | null;
};

export const EMPTY_DRAFT: EnquiryDraft = {
  product: "",
  name: "",
  company: "",
  email: "",
  phoneCode: "",
  phone: "",
  country: "",
  quantity: "",
  quantityUnit: "kg",
  purpose: "",
  destinationPort: "",
  message: null,
};

type EnquiryContext = {
  products: ProductOption[];
  /** The product of the page being viewed, if it is a product page. */
  pageProduct: ProductOption | null;
  /** What the buyer has typed so far, shared by the inline form, the modal and the WhatsApp links. */
  draft: EnquiryDraft;
  update: (patch: Partial<EnquiryDraft>) => void;
  openQuote: () => void;
  setPageProduct: (product: ProductOption | null) => void;
};

const Context = createContext<EnquiryContext | null>(null);

export function useEnquiry(): EnquiryContext {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useEnquiry must be used inside <EnquiryProvider>");
  return ctx;
}

export function EnquiryProvider({ products, children }: { products: ProductOption[]; children: ReactNode }) {
  const [draft, setDraft] = useState<EnquiryDraft>(EMPTY_DRAFT);
  const [pageProduct, setProduct] = useState<ProductOption | null>(null);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const lastProductId = useRef<string | null>(null);

  const update = useCallback((patch: Partial<EnquiryDraft>) => setDraft((d) => ({ ...d, ...patch })), []);
  const openQuote = useCallback(() => setOpen(true), []);
  const setPageProduct = useCallback((product: ProductOption | null) => {
    setProduct(product);
    // A different product: the quantity and message typed for the previous one no longer apply.
    if (product && lastProductId.current !== product.id) {
      if (lastProductId.current) setDraft((d) => ({ ...d, quantity: "", message: null }));
      lastProductId.current = product.id;
    }
  }, []);

  useEffect(() => {
    const el = dialog.current;
    if (!el || !open) return;
    if (!el.open) el.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
    };
  }, [open]);

  const value = useMemo(
    () => ({ products, pageProduct, draft, update, openQuote, setPageProduct }),
    [products, pageProduct, draft, update, openQuote, setPageProduct],
  );

  return (
    <Context.Provider value={value}>
      {children}
      {open && (
        <dialog
          ref={dialog}
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
          aria-label="Get a quote"
          data-lenis-prevent
          className="m-auto max-h-[92dvh] w-[min(44rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-[24px] bg-paper p-0 text-ink backdrop:bg-deep/60"
        >
          <div className="relative p-5 sm:p-8">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close"
              className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-xl text-plum hover:bg-skin"
            >
              ✕
            </button>
            <EnquiryForm title="Get a quote" lockedProduct={pageProduct} />
          </div>
        </dialog>
      )}
    </Context.Provider>
  );
}
