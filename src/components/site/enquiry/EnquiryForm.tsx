"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getEnquiryTokenAction, submitEnquiryAction } from "@/lib/actions/enquiry";
import { COUNTRIES, dialCodeFor } from "@/lib/countries";
import { HONEYPOT_FIELD, PURPOSES, PURPOSE_LABELS, defaultMessage } from "@/lib/enquiry-text";
import { QUANTITY_UNITS, UNIT_LABELS, type QuantityUnit } from "@/lib/product-fields";
import { enquiryInputSchema, fieldErrorsOf } from "@/lib/validation";
import { useEnquiry, type ProductOption } from "./EnquiryProvider";

const field =
  "mt-1.5 block h-12 w-full min-w-0 rounded-xl border border-hairline bg-paper px-4 text-base text-ink placeholder:text-dusk/70 focus:border-plum focus:outline-none aria-invalid:border-redonion [&[readonly]]:bg-skin";

function Labelled({ id, label, required, error, className = "", children }: { id: string; label: string; required?: boolean; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="text-sm font-bold text-plum">
        {label}
        {required && <span aria-hidden className="text-redonion"> *</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-redonion">
          {error}
        </p>
      )}
    </div>
  );
}

/** The one enquiry form, used on product pages, the contact page and the "Get a quote" window. */
export function EnquiryForm({ title = "Send an enquiry", lockedProduct = null }: { title?: string; lockedProduct?: ProductOption | null }) {
  const { products, draft, update } = useEnquiry();
  const uid = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [trap, setTrap] = useState("");
  const token = useRef<Promise<string> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // The server signs the time the form appeared (minimum fill time check).
  const startToken = () => {
    token.current = getEnquiryTokenAction().catch(() => "");
  };
  useEffect(startToken, []);

  const productName = lockedProduct?.name ?? products.find((p) => p.id === draft.product)?.name;
  const message = draft.message ?? defaultMessage(productName);

  /** id, value and accessibility attributes for one control. */
  const control = (name: string) => ({
    id: `${uid}-${name}`,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${uid}-${name}-error` : undefined,
  });
  const wrap = (name: string) => ({ id: `${uid}-${name}`, error: errors[name] });

  function showErrors(next: Record<string, string>) {
    setErrors(next);
    setTimeout(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus(), 0);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    setFormError("");
    const input = { ...draft, product: lockedProduct?.id ?? draft.product, message };
    const parsed = enquiryInputSchema.safeParse(input);
    if (!parsed.success) {
      setFormError("Please correct the highlighted fields.");
      showErrors(fieldErrorsOf(parsed.error));
      return;
    }
    setErrors({});
    setSending(true);
    try {
      const value = await token.current;
      if (!value) startToken();
      const res = await submitEnquiryAction({ ...input, token: value || (await token.current), [HONEYPOT_FIELD]: trap });
      if (res.ok) {
        setSent(true);
        update({ quantity: "", message: null, destinationPort: "", purpose: "" });
      } else {
        setFormError(res.error);
        if (res.fieldErrors) showErrors(res.fieldErrors);
        if (res.error.includes("expired")) startToken();
      }
    } catch {
      setFormError("Your enquiry could not be sent. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div role="status" className="rounded-2xl bg-skin/70 p-8 text-center">
        <p className="font-display text-2xl font-semibold text-plum">Thank you, your enquiry has been received.</p>
        <p className="mt-3 text-dusk">We will reply by email or phone with price, packing options and specifications.</p>
        <button
          type="button"
          className="mt-5 font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4"
          onClick={() => {
            setSent(false);
            startToken();
          }}
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-4">
      <h2 className="pr-10 text-2xl text-plum">{title}</h2>
      <p className="-mt-2 text-sm text-dusk">Fields marked * are required.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Your name" required {...wrap("name")}>
          <input {...control("name")} className={field} autoComplete="name" maxLength={120} value={draft.name} onChange={(e) => update({ name: e.target.value })} />
        </Labelled>
        <Labelled label="Company" {...wrap("company")}>
          <input {...control("company")} className={field} autoComplete="organization" maxLength={160} value={draft.company} onChange={(e) => update({ company: e.target.value })} />
        </Labelled>
        <Labelled label="Email" required {...wrap("email")}>
          <input {...control("email")} className={field} type="email" autoComplete="email" maxLength={200} value={draft.email} onChange={(e) => update({ email: e.target.value })} />
        </Labelled>
        <Labelled label="Country" required {...wrap("country")}>
          <select
            {...control("country")}
            className={field}
            autoComplete="country-name"
            value={draft.country}
            onChange={(e) => {
              // Fill in the dialling code, unless the buyer typed a different one.
              const keep = draft.phoneCode && draft.phoneCode !== dialCodeFor(draft.country);
              update({ country: e.target.value, ...(keep ? {} : { phoneCode: dialCodeFor(e.target.value) }) });
            }}
          >
            <option value="">Choose country…</option>
            {COUNTRIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </Labelled>
        <fieldset className="min-w-0 sm:col-span-2">
          <legend className="sr-only">Phone with country code</legend>
          <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
            <Labelled label="Code" required {...wrap("phoneCode")}>
              <input {...control("phoneCode")} className={field} inputMode="tel" autoComplete="tel-country-code" placeholder="+91" maxLength={5} value={draft.phoneCode} onChange={(e) => update({ phoneCode: e.target.value })} />
            </Labelled>
            <Labelled label="Phone / WhatsApp" required {...wrap("phone")}>
              <input {...control("phone")} className={field} type="tel" autoComplete="tel-national" maxLength={30} value={draft.phone} onChange={(e) => update({ phone: e.target.value })} />
            </Labelled>
          </div>
        </fieldset>

        <Labelled label="Product" className="sm:col-span-2" {...wrap("product")}>
          {lockedProduct ? (
            <input {...control("product")} className={field} readOnly value={lockedProduct.name} />
          ) : (
            <select {...control("product")} className={field} value={draft.product} onChange={(e) => update({ product: e.target.value })}>
              <option value="">Not sure / several products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </Labelled>

        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
          <Labelled label="Quantity" required {...wrap("quantity")}>
            <input {...control("quantity")} className={field} type="number" min="0" step="any" inputMode="decimal" value={draft.quantity} onChange={(e) => update({ quantity: e.target.value })} />
          </Labelled>
          <Labelled label="Unit" required {...wrap("quantityUnit")}>
            <select {...control("quantityUnit")} className={field} value={draft.quantityUnit} onChange={(e) => update({ quantityUnit: e.target.value as QuantityUnit })}>
              {QUANTITY_UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
          </Labelled>
        </div>
        <Labelled label="Purpose" {...wrap("purpose")}>
          <select {...control("purpose")} className={field} value={draft.purpose} onChange={(e) => update({ purpose: e.target.value })}>
            <option value="">Choose…</option>
            {PURPOSES.map((p) => (
              <option key={p} value={p}>
                {PURPOSE_LABELS[p]}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled label="Destination port" className="sm:col-span-2" {...wrap("destinationPort")}>
          <input {...control("destinationPort")} className={field} maxLength={120} placeholder="e.g. Jebel Ali" value={draft.destinationPort} onChange={(e) => update({ destinationPort: e.target.value })} />
        </Labelled>
        <Labelled label="Message" className="sm:col-span-2" {...wrap("message")}>
          <textarea {...control("message")} className={`${field} !h-auto py-3`} rows={4} maxLength={5000} value={message} onChange={(e) => update({ message: e.target.value })} />
        </Labelled>
      </div>

      {/* Honeypot: invisible to people and screen readers, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
        </label>
      </div>

      {formError && (
        <p role="alert" className="rounded-xl bg-redonion/10 px-4 py-3 font-semibold text-redonion">
          {formError}
        </p>
      )}
      <button type="submit" disabled={sending} className="inline-flex h-12 items-center justify-center rounded-full bg-plum px-7 font-bold text-white hover:bg-deep disabled:opacity-60 sm:justify-self-start">
        {sending ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
