import { requireAdmin } from "@/lib/auth-guard";
import { logoutAction } from "@/lib/actions/auth";

/** Signed-in admin name and a sign-out button. Reads the session, so render it inside <Suspense>. */
export async function AdminUser() {
  const session = await requireAdmin();

  return (
    <div className="space-y-2 border-t border-stone-800 pt-4 text-sm">
      <p className="truncate text-stone-300" title={session.user.email ?? undefined}>
        {session.user.name ?? session.user.email}
      </p>
      <form action={logoutAction}>
        <button type="submit" className="text-stone-400 underline hover:text-white">
          Sign out
        </button>
      </form>
    </div>
  );
}
