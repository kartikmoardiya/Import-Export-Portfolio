import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { auth } from "@/auth";

export type AdminSession = Session & { user: { id: string } };

function isAdminSession(session: Session | null): session is AdminSession {
  return Boolean(session?.user?.id);
}

/**
 * Use at the top of every admin page and every admin server action.
 * Redirects to the login page when there is no valid admin session.
 */
export async function requireAdmin(): Promise<AdminSession> {
  // Wait for the real request first: Auth.js calls new Date() to check the
  // session expiry, which Next 16 Cache Components rejects during prerendering.
  // headers() alone is not enough: Partial Prefetching prerenders with request
  // headers available (runtime prefetch). connection() stops prerendering here.
  await headers();
  await connection();
  const session = await auth();
  if (!isAdminSession(session)) redirect("/admin/login");
  return session;
}

/**
 * Use at the top of every admin API route handler. Returns the session, or a
 * 401 response that the handler should return as is.
 */
export async function requireAdminApi(): Promise<
  { session: AdminSession; response?: never } | { session?: never; response: Response }
> {
  await headers();
  await connection();
  const session = await auth();
  if (!isAdminSession(session)) {
    return { response: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session };
}
