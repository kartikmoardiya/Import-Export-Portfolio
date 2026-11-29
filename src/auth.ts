import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "@/auth.config";
import { dbConnect } from "@/lib/db";
import { loginSchema } from "@/lib/validation";
import {
  clearLoginFailures,
  clientIp,
  isLoginBlocked,
  rateLimitKeys,
  recordLoginFailure,
} from "@/lib/login-rate-limit";
import { Admin } from "@/models/Admin";

export class TooManyAttemptsError extends CredentialsSignin {
  code = "rate_limited";
}

// Compared against when the email is unknown, so that a missing account takes
// as long as a wrong password and does not reveal which emails exist.
const DUMMY_HASH = "$2b$12$86x56eFxeCw9tpmub49P2Oaa/vMS.ZQsiEcbT8BpxjQ/U0mLRcoiO";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw, request) {
        const parsed = loginSchema.safeParse(raw);        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const keys = rateLimitKeys(email, clientIp(request));
        if (await isLoginBlocked(keys)) throw new TooManyAttemptsError();

        await dbConnect();
        const admin = await Admin.findOne({ email }).select("+passwordHash").lean();
        const valid = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);

        if (!admin || !valid) {
          await recordLoginFailure(keys);
          return null;
        }

        await clearLoginFailures(keys);
        return { id: admin._id.toString(), name: admin.name, email: admin.email };
      },
    }),
  ],
});
