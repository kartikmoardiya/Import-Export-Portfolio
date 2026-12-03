"use client";

import { useState, useTransition } from "react";
import { saveEnquiryNotesAction, setEnquiryStatusAction } from "@/lib/actions/enquiry-admin";
import { useToast } from "./Toast";
import { btnPrimary, cardCls, Field, inputCls } from "./ui";

/** Status dropdown and internal notes on the enquiry detail page. */
export function EnquiryControls({ id, status, notes }: { id: string; status: string; notes: string }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(status);
  const [text, setText] = useState(notes);

  const run = (action: () => ReturnType<typeof setEnquiryStatusAction>, onFail?: () => void) =>
    startTransition(async () => {
      const res = await action();
      if (res.ok) toast.success(res.message);
      else {
        toast.error(res.error);
        onFail?.();
      }
    });

  return (
    <section className={`${cardCls} space-y-4`}>
      <Field label="Status" htmlFor="e-status">
        <select
          id="e-status"
          className={inputCls}
          value={current}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            const before = current;
            setCurrent(next);
            run(() => setEnquiryStatusAction(id, next), () => setCurrent(before));
          }}
        >
          <option value="new">New</option>
          <option value="replied">Replied</option>
          <option value="closed">Closed</option>
        </select>
      </Field>
      <Field label="Internal notes" htmlFor="e-notes" hint="Only visible in admin.">
        <textarea id="e-notes" className={inputCls} rows={5} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <button type="button" className={btnPrimary} disabled={pending} onClick={() => run(() => saveEnquiryNotesAction(id, text))}>
        {pending ? "Saving…" : "Save notes"}
      </button>
    </section>
  );
}
