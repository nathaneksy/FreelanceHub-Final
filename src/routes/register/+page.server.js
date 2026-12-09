import { fail, redirect } from "@sveltejs/kit";
import { accountDestination, requestDraftUrl } from "../../lib/request-flow.js";
import { unavailableAction } from "../../lib/server/backend.js";
import { SignupError } from "../../lib/server/signup-errors.js";

export function load({ locals, url }) {
  const returnTo = url.searchParams.get("returnTo");
  if (locals.user)
    redirect(303, accountDestination(returnTo, locals.user.role));
  return {
    accountsAvailable: Boolean(locals.accountAuth),
    returningToRequest: returnTo === requestDraftUrl,
  };
}

export const actions = {
  default: async ({ locals, request, url }) => {
    if (!locals.accountAuth) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    const fields = await request.formData();
    const name = fields.get("name");
    const email = fields.get("email");
    const password = fields.get("password");
    const role = fields.get("role") || "client";
    if (!["client", "freelancer"].includes(role))
      return fail(400, { error: "Choose a client or freelancer account." });
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      typeof email !== "string" ||
      !email.trim() ||
      email.length > 254 ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 1024
    ) {
      return fail(400, {
        error:
          "Enter your name, a valid email, and a password with at least eight characters.",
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
      return fail(503, { error: "This account type is unavailable." });
    let outcome;
    try {
      outcome = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        returnTo: destination,
      });
    } catch (error) {
      if (error instanceof SignupError)
        return fail(error.status, { error: error.message });
      throw error;
    }
    if (outcome === "confirmation-required")
      return { confirmationRequired: true };
    if (outcome !== "signed-in")
      return fail(400, {
        error:
          "Could not create an account. Check your details or try logging in.",
      });

    redirect(303, destination);
  },
};
