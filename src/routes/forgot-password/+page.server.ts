import type { RequestEvent } from "@sveltejs/kit";
import { fail } from "@sveltejs/kit";

export function load({ locals }: RequestEvent) {
  return { accountsAvailable: Boolean(locals.supabase) };
}

export const actions = {
  default: async ({ locals, request, url }: RequestEvent) => {
    if (!locals.supabase) {
      return fail(503, {
        error: "Password recovery is currently unavailable.",
      });
    }
    const fields = await request.formData().catch(() => null);
    const email = fields?.get("email");
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return fail(400, { error: "Enter a valid email address." });
    }
    try {
      await locals.supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: new URL("/auth/callback", url.origin).href,
      });
    } catch {
      // Use the same response for all valid addresses to avoid exposing account status.
    }
    return { submitted: true };
  },
};
