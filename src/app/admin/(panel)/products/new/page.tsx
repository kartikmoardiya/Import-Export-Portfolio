import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";
import { listCategoryOptions } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth-guard";

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await listCategoryOptions();

  return (
    <div>
      <PageHeader title="Add product" />
      <ProductForm
        categories={categories}
        initial={{
          id: null,
          categoryId: "",
          name: "",
          slug: "",
          shortDescription: "",
          description: "",
          specs: [],
          images: [],
          isFeatured: false,
          isActive: true,
          seoTitle: "",
          seoDescription: "",
          moq: null,
          packSizes: [],
          packagingType: "",
        }}
      />
    </div>
  );
}
