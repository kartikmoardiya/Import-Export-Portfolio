import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { PURPOSES } from "@/lib/enquiry-text";
import { QUANTITY_UNITS } from "@/lib/product-fields";

export const ENQUIRY_STATUSES = ["new", "replied", "closed"] as const;
export const EMAIL_STATUSES = ["pending", "sent", "failed"] as const;

const enquirySchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    /** Name at the time of the enquiry, so it survives a rename or delete. */
    productName: { type: String, default: "", trim: true },
    name: { type: String, required: true, trim: true },
    company: { type: String, default: "", trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    /** Country code and number, e.g. "+91 98765 43210". */
    phone: { type: String, default: "", trim: true },
    country: { type: String, default: "", trim: true },
    quantity: { type: Number, default: null },
    quantityUnit: { type: String, enum: [...QUANTITY_UNITS, null], default: null },
    purpose: { type: String, enum: [...PURPOSES, null], default: null },
    destinationPort: { type: String, default: "", trim: true },
    message: { type: String, default: "", trim: true },
    status: { type: String, enum: ENQUIRY_STATUSES, default: "new", index: true },
    /** Internal notes, never shown to the buyer. */
    notes: { type: String, default: "" },
    emailStatus: { type: String, enum: EMAIL_STATUSES, default: "pending", index: true },
    emailError: { type: String, default: "" },
    emailId: { type: String, default: "" },
  },
  { timestamps: true },
);

enquirySchema.index({ createdAt: -1 });

export type EnquiryDoc = InferSchemaType<typeof enquirySchema>;

export const Enquiry: Model<EnquiryDoc> =
  (models.Enquiry as Model<EnquiryDoc>) || model<EnquiryDoc>("Enquiry", enquirySchema);
