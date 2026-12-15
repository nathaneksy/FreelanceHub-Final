import type { RequestEvent } from "@sveltejs/kit";
import { fail } from "@sveltejs/kit";
import {
  recoveryCookie,
  resetPasswordPath,
  verifiedRecoverySession,
} from "../../lib/server/password-recovery.ts";

async function canReset(
  locals: App.Locals,
  cookies: import("@sveltejs/kit").Cookies,
) {
  const recoverySession = cookies.get(recoveryCookie);
  return Boolean(
    recoverySession &&
    recoverySession ===
      (await verifiedRecoverySession(locals.supabase?.auth, locals.user)),
  );
}

export async function load({ locals, cookies }: RequestEvent) {
  return { canReset: await canReset(locals, cookies) };
}

export const actions = {
  default: async ({ locals, request, cookies }: RequestEvent) => {
    if (!(await canReset(locals, cookies))) {
      return fail(403, { expired: true });
    }
    const fields = await request.formData().catch(() => null);
    const password = fields?.get("password");
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 1024 ||
      !password.trim()
    ) {
      return fail(400, {
        error: "Use a password between 8 and 1024 characters.",
      });
    }
    if (password !== fields?.get("confirmPassword")) {
      return fail(400, { error: "The passwords must match." });
    }

    try {
      const { error } = await locals.supabase!.auth.updateUser({ password });
      if (error?.code === "weak_password") {
        return fail(400, { error: "Choose a stronger password." });
      }
      if (error?.code === "same_password") {
        return fail(400, {
          error: "Choose a password different from your current one.",
        });
      }
      if (error) throw error;
    } catch {
      return fail(503, {
        error: "Could not update your password. Please try again.",
      });
    }

    cookies.delete(recoveryCookie, { path: resetPasswordPath });
    return { updated: true };
  },
};
