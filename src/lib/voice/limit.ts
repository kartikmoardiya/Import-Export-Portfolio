import "server-only";
import { dbConnect } from "@/lib/db";
import { RateLimit } from "@/models/RateLimit";

// A daily cap on AI calls per admin, so a stuck microphone or a loop can never
// run up a bill or burn through a free quota. VOICE_DAILY_LIMIT, default 300.

const DAY_MS = 24 * 60 * 60 * 1000;

export function voiceDailyLimit(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.VOICE_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : 300;
}

/** Counts one AI call; false when this admin is over the limit for today (India time). */
export async function takeVoiceSlot(adminId: string, now = new Date()): Promise<boolean> {
  await dbConnect();
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
  const key = `voice:${adminId}:${day}`;
  const bump = () =>
    RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + DAY_MS + 60 * 60 * 1000) } },
      { upsert: true, returnDocument: "after" },
    ).lean();
  const doc = await bump().catch((error: { code?: number }) => {
    if (error?.code === 11000) return bump();
    throw error;
  });
  return (doc?.count ?? 1) <= voiceDailyLimit();
}
