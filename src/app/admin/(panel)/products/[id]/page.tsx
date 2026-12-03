import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";
import { getProductForm, listCategoryOptions } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

// Admin pages read the login session on every request, so they cannot be
// prerendered for instant navigation. Opt out of that check (Next 16 Cache Components).
export const instant = false;

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [product, categories] = await Promise.all([getProductForm(id), listCategoryOptions()]);
  if (!product) notFound();

  return (
    <div>
      <PageHeader title={`Edit: ${product.name}`} />
      <ProductForm initial={product} categories={categories} />
    </div>
  );
}
