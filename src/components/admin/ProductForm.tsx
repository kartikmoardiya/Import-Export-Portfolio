"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveProductAction } from "@/lib/actions/catalog";
import type { CategoryOption, ImageDTO, ProductFormData, SpecDTO } from "@/lib/catalog-types";
import type { QuantityUnit } from "@/lib/product-fields";
import { ImageUploader } from "./ImageUploader";
import { OrderInfoFields } from "./OrderInfoFields";
import { SlugField } from "./SlugField";
import { SpecEditor } from "./SpecEditor";
import { useToast } from "./Toast";
import { useUploadSession } from "./upload";
import { useSlug } from "./useSlug";
import { btnPrimary, btnSecondary, cardCls, Field, inputCls } from "./ui";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={cardCls}>
      <h2 className="mb-4 text-base font-semibold text-stone-900">{title}</h2>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function ProductForm({ initial, categories }: { initial: ProductFormData; categories: CategoryOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const session = useUploadSession();
  const [pending, startTransition] = useTransition();

  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [name, setName] = useState(initial.name);
  const [shortDescription, setShortDescription] = useState(initial.shortDescription);
  const [description, setDescription] = useState(initial.description);
  const [specs, setSpecs] = useState<SpecDTO[]>(initial.specs);
  const [images, setImages] = useState<ImageDTO[]>(initial.images);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [seoTitle, setSeoTitle] = useState(initial.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initial.seoDescription);
  const [moqValue, setMoqValue] = useState(initial.moq ? String(initial.moq.value) : "");
  const [moqUnit, setMoqUnit] = useState<QuantityUnit>(initial.moq?.unit ?? "kg");
  const [packSizes, setPackSizes] = useState<string[]>(initial.packSizes);
  const [packagingType, setPackagingType] = useState(initial.packagingType);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const slug = useSlug({ kind: "product", id: initial.id, name, initialSlug: initial.slug });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      // Rows left completely empty are dropped; half-filled rows are reported by validation.
      const cleanSpecs = specs.filter((s) => s.label.trim() || s.value.trim());
      const res = await saveProductAction(initial.id, {
        category: categoryId,
        name,
        slug: slug.slug || undefined,
        shortDescription,
        description,
        specs: cleanSpecs,
        images,
        isFeatured,
        isActive,
        seoTitle,
        seoDescription,
        moq: moqValue.trim() ? { value: moqValue, unit: moqUnit } : null,
        packSizes,
        packagingType,
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      session.markSaved();
      toast.success(res.message);
      router.push("/admin/products");
      router.refresh();
    });
  }

  async function cancel() {
    await session.discardAll();
    router.push("/admin/products");
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-5">
      <Section title="Basics">
        <Field label="Category" htmlFor="p-cat" error={errors.category ?? errors.categoryId}>
          <select id="p-cat" className={inputCls} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
            <option value="" disabled>
              Choose a category…
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Name" htmlFor="p-name" error={errors.name}>
          <input id="p-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={160} />
        </Field>
        <SlugField state={slug} id="p-slug" error={errors.slug} />
        <Field label="Short description" htmlFor="p-short" hint="One or two lines, shown on product cards." error={errors.shortDescription}>
          <textarea id="p-short" className={inputCls} rows={2} maxLength={300} value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} />
        </Field>
        <Field
          label="Description"
          htmlFor="p-desc"
          error={errors.description}
          hint="Plain text. Basic Markdown works: **bold**, *italic*, - bullet lists, blank line for a new paragraph."
        >
          <textarea id="p-desc" className={`${inputCls} font-mono`} rows={8} maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </Section>

      <Section title="Order info">
        <OrderInfoFields
          moqValue={moqValue}
          moqUnit={moqUnit}
          packSizes={packSizes}
          packagingType={packagingType}
          specs={specs}
          errors={errors}
          onMoqValue={setMoqValue}
          onMoqUnit={setMoqUnit}
          onPackSizes={setPackSizes}
          onPackagingType={setPackagingType}
          onSpecs={setSpecs}
        />
      </Section>

      <Section title="Specifications">
        <SpecEditor specs={specs} onChange={setSpecs} />
        {errors.specs ? <p className="text-xs font-medium text-red-600">Every row needs both a label and a value.</p> : null}
      </Section>

      <Section title="Images">
        <ImageUploader folder="products" images={images} onChange={setImages} session={session} multiple max={10} />
      </Section>

      <Section title="Visibility">
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" className="h-5 w-5 accent-amber-600" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active (visible on the website)
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" className="h-5 w-5 accent-amber-600" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
          Featured on the homepage
        </label>
      </Section>

      <Section title="SEO">
        <Field label="SEO title" htmlFor="p-seot" error={errors.seoTitle} hint={`${seoTitle.length}/70. Leave empty to use the product name.`}>
          <input id="p-seot" className={inputCls} maxLength={70} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
        </Field>
        <Field label="SEO description" htmlFor="p-seod" error={errors.seoDescription} hint={`${seoDescription.length}/170. Leave empty to use the short description.`}>
          <textarea id="p-seod" className={inputCls} rows={3} maxLength={170} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
        </Field>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-stone-200 bg-stone-50/95 p-4 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-lg sm:border">
        <Link href="/admin/products" onClick={(e) => { e.preventDefault(); void cancel(); }} className={btnSecondary}>
          Cancel
        </Link>
        <button type="submit" className={btnPrimary} disabled={pending || slug.status === "taken" || slug.status === "invalid"}>
          {pending ? "Saving…" : initial.id ? "Save changes" : "Create product"}
        </button>
      </div>
    </form>
  );
}
