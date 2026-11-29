import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

// Failed-login counters used for rate limiting. Stored in MongoDB (not in
// memory) so the limit holds across Vercel serverless instances. MongoDB's TTL
// monitor deletes each document once expiresAt has passed.
const loginAttemptSchema = new Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export type LoginAttemptDoc = InferSchemaType<typeof loginAttemptSchema>;

export const LoginAttempt: Model<LoginAttemptDoc> =
  (models.LoginAttempt as Model<LoginAttemptDoc>) ||
  model<LoginAttemptDoc>("LoginAttempt", loginAttemptSchema);
