import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Next.js 16 renamed middleware.ts to proxy.ts. This is the first line of
// defence for /admin/* and /api/admin/*; the allow/deny rules live in
// authConfig.callbacks.authorized. Pages, server actions and API routes check
// the session again themselves (see src/lib/auth-guard.ts).
const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
