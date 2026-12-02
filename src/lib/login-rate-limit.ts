import "server-only";
import { dbConnect } from "@/lib/db";
import { LoginAttempt } from "@/models/LoginAttempt";

/** Failed attempts allowed per key inside the window before login is blocked. */
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
/** Fixed pause after each failed attempt, to slow down guessing. */
const FAILURE_DELAY_MS = 1000;

/** One counter per IP and one per email, so neither can be brute-forced. */
export function rateLimitKeys(email: string, ip: string): string[] {
  return [`ip:${ip}`, `email:${email.toLowerCase()}`];
}

export async function isLoginBlocked(keys: string[]): Promise<boolean> {
  await dbConnect();
  const blocked = await LoginAttempt.exists({
    key: { $in: keys },
    count: { $gte: MAX_FAILURES },
    expiresAt: { $gt: new Date() },
  });
  return Boolean(blocked);
}

export async function recordLoginFailure(keys: string[]): Promise<void> {
  await dbConnect();
  const now = new Date();
  await Promise.all(
    keys.map(async (key) => {
      // Reset an expired window that the TTL monitor has not removed yet.
      await LoginAttempt.deleteOne({ key, expiresAt: { $lte: now } });
      await LoginAttempt.updateOne(
        { key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + WINDOW_MS) } },
        { upsert: true },
      );
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
}

export async function clearLoginFailures(keys: string[]): Promise<void> {
  await dbConnect();
  await LoginAttempt.deleteMany({ key: { $in: keys } });
}

export function clientIp(request: Request | undefined): string {
  const forwarded = request?.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request?.headers.get("x-real-ip") || "unknown";
}
