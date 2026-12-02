import { Schema } from "mongoose";

/** Cloudinary image reference, embedded in categories and products. */
export const imageSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, trim: true },
  },
  { _id: false },
);
