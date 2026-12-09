import "server-only";
import { createHash } from "node:crypto";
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

// ------------------------------------------------------------ public website
// Anyone can call the public voice routes, so they are limited three ways:
// per IP per hour, per IP per day, and for the whole site per day. IPs are
// stored hashed. Only calls that reach the AI count; matching in the browser is free.

export const PUBLIC_IP_PER_HOUR = 20;
export const PUBLIC_IP_PER_DAY = 60;
const HOUR_MS = 60 * 60 * 1000;

export function publicDailyLimit(kind: "ai" | "stt", env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(kind === "ai" ? env.PUBLIC_VOICE_DAILY_LIMIT : env.PUBLIC_VOICE_STT_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : kind === "ai" ? 600 : 300;
}

const indiaDay = (now: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
const hourSlot = (now: Date) => Math.floor(now.getTime() / HOUR_MS);

async function bumpCount(key: string, ttlMs: number, now: Date): Promise<number> {
  const bump = () =>
    RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + ttlMs) } },
      { upsert: true, returnDocument: "after" },
    ).lean();
  const doc = await bump().catch((error: { code?: number }) => {
    if (error?.code === 11000) return bump();
    throw error;
  });
  return doc?.count ?? 1;
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`public-voice:${ip}`).digest("hex").slice(0, 32);
}

/** Counts one public AI or speech call; false when this IP or the whole site is over its limit. */
export async function takePublicVoiceSlot(ip: string, kind: "ai" | "stt", now = new Date()): Promise<boolean> {
  await dbConnect();
  const ipKey = hashIp(ip);
  const day = indiaDay(now);
  // Keys carry the hour / day, so a new window simply starts a new counter.
  const [perHour, perDay] = await Promise.all([
    bumpCount(`pvoice:ip:${ipKey}:h${hourSlot(now)}`, 2 * HOUR_MS, now),
    bumpCount(`pvoice:ip:${ipKey}:${day}`, DAY_MS + HOUR_MS, now),
  ]);
  if (perHour > PUBLIC_IP_PER_HOUR || perDay > PUBLIC_IP_PER_DAY) return false;
  const site = await bumpCount(`pvoice:site:${kind}:${day}`, DAY_MS + HOUR_MS, now);
  return site <= publicDailyLimit(kind);
}
