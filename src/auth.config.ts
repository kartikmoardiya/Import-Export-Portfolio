import type { NextAuthConfig } from "next-auth";

// Light config with no database or bcrypt imports, shared by the proxy
// (src/proxy.ts) and the full Auth.js setup (src/auth.ts).
export const authConfig = {
  pages: { signIn: "/admin/login" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [],
  trustHost: true,
  callbacks: {
    // Runs in the proxy for every matched request.
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const loggedIn = Boolean(auth?.user);

      if (pathname === "/admin/login") {
        return loggedIn ? Response.redirect(new URL("/admin", request.nextUrl)) : true;
      }
      if (pathname.startsWith("/api/admin")) {
        return loggedIn || Response.json({ error: "Unauthorized" }, { status: 401 });
      }
      // Everything else under /admin: false sends the visitor to the login page.
      return loggedIn;
    },
    jwt({ token, user }) {
      if (user?.id) token.adminId = user.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.adminId === "string") session.user.id = token.adminId;
      return session;
    },
  },
} satisfies NextAuthConfig;
