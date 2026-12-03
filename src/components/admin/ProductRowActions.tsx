"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProductAction, duplicateProductAction } from "@/lib/actions/catalog";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./Toast";
import { btnDangerOutline, btnSecondary } from "./ui";

export function ProductRowActions({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function duplicate() {
    startTransition(async () => {
      const res = await duplicateProductAction(id);
      if (!res.ok) return toast.error(res.error);
      toast.success(res.message);
      router.push(`/admin/products/${res.id}`);
    });
  }

  function remove() {
    startTransition(async () => {
      const res = await deleteProductAction(id);
      setConfirming(false);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex flex-wrap gap-2 md:justify-end">
        <Link href={`/admin/products/${id}`} className={btnSecondary}>
          Edit
        </Link>
        <button type="button" className={btnSecondary} onClick={duplicate} disabled={pending}>
          Duplicate
        </button>
        <button type="button" className={btnDangerOutline} onClick={() => setConfirming(true)} disabled={pending}>
          Delete
        </button>
      </div>
      <ConfirmDialog open={confirming} title={`Delete "${name}"?`} busy={pending} onCancel={() => setConfirming(false)} onConfirm={remove}>
        <p>This cannot be undone. Its images will also be deleted from Cloudinary.</p>
      </ConfirmDialog>
    </>
  );
}
