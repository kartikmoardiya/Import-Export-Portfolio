// Plain, serialisable shapes passed between server and client components (no server-only imports).

import type { Moq } from "@/lib/product-fields";

export type ImageDTO = { url: string; publicId: string };
export type SpecDTO = { label: string; value: string };

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentName: string | null;
  depth: number;
  productCount: number;
  childCount: number;
  isActive: boolean;
  sortOrder: number;
  imageUrl: string | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
};

export type CategoryFormData = {
  id: string | null;
  name: string;
  slug: string;
  parentId: string;
  description: string;
  image: ImageDTO | null;
  isActive: boolean;
};

/** Dropdown entry. `label` is the full path, e.g. "Dehydrated Onion & Garlic > White Onion". */
export type CategoryOption = { id: string; label: string };

export type ProductRow = {
  id: string;
  name: string;
  slug: string;
  categoryLabel: string;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  updatedAt: string;
};

export type ProductListResult = {
  rows: ProductRow[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
};

export type ProductFormData = {
  id: string | null;
  categoryId: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  specs: SpecDTO[];
  images: ImageDTO[];
  isFeatured: boolean;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
  moq: Moq | null;
  packSizes: string[];
  packagingType: string;
};

/** What every server action returns. Actions never throw for expected problems. */
export type ActionResult<T extends object = object> =
  | ({ ok: true; message: string } & T)
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
