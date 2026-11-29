"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";

export type LoginState = { error?: string } | undefined;

/** Only allow redirects back into the admin area (no open redirects). */
function safeCallbackUrl(value: FormDataEntryValue | null): string {
  if (typeof value !== "string" || !value) return "/admin";
  try {
    // Auth.js passes an absolute URL; keep only the path so a foreign host is ignored.
    const { pathname, search } = new URL(value, "http://localhost");
    const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
    return isAdminPath && pathname !== "/admin/login" ? pathname + search : "/admin";
  } catch {
    return "/admin";
  }
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: safeCallbackUrl(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return {
        error:
          error.code === "rate_limited"
            ? "Too many failed attempts. Please wait 15 minutes and try again."
            : "Invalid email or password.",
      };
    }
    if (error instanceof AuthError) return { error: "Sign-in failed. Please try again." };
    // Successful sign-in throws a redirect; let Next.js handle it.
    throw error;
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/admin/login" });
}
