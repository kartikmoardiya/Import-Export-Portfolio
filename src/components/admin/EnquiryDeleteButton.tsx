"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteEnquiryAction } from "@/lib/actions/enquiry-admin";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./Toast";
import { btnDangerOutline } from "./ui";

/** Delete button with an "are you sure?" step, on the enquiry detail page. */
export function EnquiryDeleteButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const res = await deleteEnquiryAction(id);
      setConfirming(false);
      if (!res.ok) return toast.error(res.error);
      toast.success(res.message);
      router.push("/admin/enquiries");
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className={btnDangerOutline} onClick={() => setConfirming(true)} disabled={pending}>
        Delete enquiry
      </button>
      <ConfirmDialog
        open={confirming}
        title={`Delete the enquiry from "${name}"?`}
        busy={pending}
        onCancel={() => setConfirming(false)}
        onConfirm={remove}
      >
        <p>This cannot be undone. The enquiry and your notes on it will be removed.</p>
      </ConfirmDialog>
    </>
  );
}
