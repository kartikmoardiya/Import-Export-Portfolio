import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { QUANTITY_UNITS } from "@/lib/product-fields";
import { slugify } from "@/lib/slug";
import { imageSchema } from "./shared";

const specSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const moqSchema = new Schema(
  {
    value: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true, enum: QUANTITY_UNITS },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortDescription: { type: String, default: "", trim: true },
    description: { type: String, default: "" },
    specs: { type: [specSchema], default: [] },
    images: { type: [imageSchema], default: [] },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    seoTitle: { type: String, default: "", trim: true },
    seoDescription: { type: String, default: "", trim: true },
    // Order info. All optional: products saved before these fields existed stay valid.
    moq: { type: moqSchema, default: undefined },
    packSizes: { type: [String], default: [] },
    packagingType: { type: String, default: "", trim: true },
  },
  { timestamps: true },
);

productSchema.index({ category: 1, isActive: 1, sortOrder: 1 });

productSchema.pre("validate", function () {
  if (!this.slug && this.name) this.slug = slugify(this.name);
});

export type ProductDoc = InferSchemaType<typeof productSchema>;

export const Product: Model<ProductDoc> =
  (models.Product as Model<ProductDoc>) || model<ProductDoc>("Product", productSchema);
