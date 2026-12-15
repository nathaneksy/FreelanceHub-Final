import type { RequestEvent } from "@sveltejs/kit";
import { fail, redirect } from "@sveltejs/kit";
import { accountDestination, requestDraftUrl } from "../../lib/request-flow.ts";
import { validateClientRegistration } from "../../lib/server/registration.ts";
import { unavailableAction } from "../../lib/server/backend.ts";
import { SignupError } from "../../lib/server/signup-errors.ts";

export function load({ locals, url }: RequestEvent) {
  const returnTo = url.searchParams.get("returnTo");
  if (locals.user)
    redirect(303, accountDestination(returnTo, locals.user.role));
  return {
    accountsAvailable: Boolean(locals.accountAuth),
    returningToRequest: returnTo === requestDraftUrl,
  };
}

export const actions = {
  default: async ({ locals, request, url }: RequestEvent) => {
    if (!locals.accountAuth) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    if (locals.user) {
      return fail(409, {
        error:
          "You are already signed in. Sign out before creating another account.",
      });
    }

    let fields;
    try {
      fields = await request.formData();
    } catch {
      return fail(400, {
        error: "The form could not be read. Please try again.",
      });
    }
    const { values, errors, input } = validateClientRegistration(fields);
    const role = fields.get("role") ?? "client";
    if (role !== "client" && role !== "freelancer") {
      return fail(400, {
        error: "Choose a client or freelancer account.",
        values,
      });
    }
    values.role = role;
    if (!input) {
      return fail(400, {
        error: "Please correct the highlighted fields.",
        errors,
        values,
      });
    }

    const destination = accountDestination(
      url.searchParams.get("returnTo"),
      role,
    );
    const register =
      role === "freelancer"
        ? locals.accountAuth.registerFreelancer
        : locals.accountAuth.registerClient;
    if (!register)
      return fail(503, { error: "This account type is unavailable.", values });
    let outcome;
    try {
      outcome = await register({ ...input, returnTo: destination });
    } catch (error) {
      if (error instanceof SignupError)
        return fail(error.status, { error: error.message, values });
      // Unexpected provider responses may contain credentials or account identifiers.
      return fail(503, {
        error:
          "We could not create your account right now. Please try again later.",
        values,
      });
    }
    if (outcome === "confirmation-required")
      return { confirmationRequired: true };
    if (outcome !== "signed-in")
      return fail(400, {
        error:
          "Could not create an account. Check your details or try logging in if you already have an account.",
        values,
      });

    redirect(303, destination);
  },
};
