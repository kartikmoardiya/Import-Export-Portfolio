import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const ENQUIRY_STATUSES = ["new", "replied", "closed"] as const;

const enquirySchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    name: { type: String, required: true, trim: true },
    company: { type: String, default: "", trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    country: { type: String, default: "", trim: true },
    quantity: { type: String, default: "", trim: true },
    message: { type: String, default: "", trim: true },
    status: { type: String, enum: ENQUIRY_STATUSES, default: "new", index: true },
  },
  { timestamps: true },
);

export type EnquiryDoc = InferSchemaType<typeof enquirySchema>;

export const Enquiry: Model<EnquiryDoc> =
  (models.Enquiry as Model<EnquiryDoc>) || model<EnquiryDoc>("Enquiry", enquirySchema);
