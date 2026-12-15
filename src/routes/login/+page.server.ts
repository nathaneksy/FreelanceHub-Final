import type { RequestEvent } from "@sveltejs/kit";
import { fail, redirect } from "@sveltejs/kit";
import { accountDestination, requestDraftUrl } from "../../lib/request-flow.ts";

import {
  backendUnavailableMessage,
  unavailableAction,
} from "../../lib/server/backend.ts";
export function load({ locals, url }: RequestEvent) {
  const returnTo = url.searchParams.get("returnTo");
  if (locals.user)
    redirect(303, accountDestination(returnTo, locals.user.role));

  return {
    message: backendUnavailableMessage,
    accountsAvailable: Boolean(locals.accountAuth),
    returningToRequest: returnTo === requestDraftUrl,
    emailLinkFailed: url.searchParams.get("confirmation") === "failed",
  };
}
export const actions = {
  default: async ({ locals, request, url }: RequestEvent) => {
    if (!locals.accountAuth) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    const fields = await request.formData().catch(() => null);
    if (!fields)
      return fail(400, {
        error: "The form could not be read. Please try again.",
      });
    const email = fields.get("email");
    const password = fields.get("password");
    if (
      typeof email !== "string" ||
      !email.trim() ||
      email.length > 254 ||
      typeof password !== "string" ||
      !password ||
      password.length > 1024
    ) {
      return fail(400, { error: "Enter your email and password." });
    }

    let account;
    try {
      account = await locals.accountAuth.signIn({
        email: email.trim(),
        password,
      });
    } catch {
      return fail(503, {
        error: "Sign-in is temporarily unavailable. Please try again.",
      });
    }
    if (!account)
      return fail(401, { error: "Email or password is incorrect." });

    redirect(
      303,
      accountDestination(url.searchParams.get("returnTo"), account.role),
    );
  },
};
