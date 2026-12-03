"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveCategoryAction } from "@/lib/actions/catalog";
import type { CategoryFormData, CategoryOption, ImageDTO } from "@/lib/catalog-types";
import { ImageUploader } from "./ImageUploader";
import { SlugField } from "./SlugField";
import { useToast } from "./Toast";
import { useUploadSession } from "./upload";
import { useSlug } from "./useSlug";
import { btnPrimary, btnSecondary, cardCls, Field, inputCls } from "./ui";

export function CategoryForm({ initial, parentOptions }: { initial: CategoryFormData; parentOptions: CategoryOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const session = useUploadSession();
  const [pending, startTransition] = useTransition();

  const [name, setName] = useState(initial.name);
  const [parentId, setParentId] = useState(initial.parentId);
  const [description, setDescription] = useState(initial.description);
  const [images, setImages] = useState<ImageDTO[]>(initial.image ? [initial.image] : []);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const slug = useSlug({ kind: "category", id: initial.id, name, initialSlug: initial.slug });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCategoryAction(initial.id, {
        name,
        slug: slug.slug || undefined,
        parent: parentId || null,
        description,
        image: images[0] ?? null,
        isActive,
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      session.markSaved();
      toast.success(res.message);
      router.push("/admin/categories");
      router.refresh();
    });
  }

  async function cancel() {
    await session.discardAll();
    router.push("/admin/categories");
  }

  return (
    <form onSubmit={submit} className={`${cardCls} max-w-2xl space-y-5`}>
      <Field label="Name" htmlFor="cat-name" error={errors.name}>
        <input id="cat-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} />
      </Field>

      <SlugField state={slug} id="cat-slug" error={errors.slug} />

      <Field label="Parent category" htmlFor="cat-parent" error={errors.parentId ?? errors.parent} hint="Leave empty for a top-level category.">
        <select id="cat-parent" className={inputCls} value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">None (top level)</option>
          {parentOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Description" htmlFor="cat-desc" error={errors.description}>
        <textarea id="cat-desc" className={inputCls} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
      </Field>

      <div>
        <p className="mb-1 text-sm font-medium text-stone-800">Image</p>
        <ImageUploader folder="categories" images={images} onChange={setImages} session={session} />
      </div>

      <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
        <input type="checkbox" className="h-5 w-5 accent-amber-600" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        Active (visible on the website)
      </label>

      <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-4 sm:flex-row sm:justify-end">
        <Link href="/admin/categories" onClick={(e) => { e.preventDefault(); void cancel(); }} className={btnSecondary}>
          Cancel
        </Link>
        <button type="submit" className={btnPrimary} disabled={pending || slug.status === "taken" || slug.status === "invalid"}>
          {pending ? "Saving…" : initial.id ? "Save changes" : "Create category"}
        </button>
      </div>
    </form>
  );
}
