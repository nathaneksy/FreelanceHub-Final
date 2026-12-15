const messages: Record<string, string> = {
  email_address_not_authorized:
    "Confirmation email cannot be sent to this address in the current test setup. Use an authorized test email or contact the project administrator.",
  email_address_invalid:
    "Use a valid email address with an inbox you can access. Example/test addresses may be rejected by the account service.",
  over_email_send_rate_limit:
    "The confirmation-email limit has been reached. Wait before trying again.",
  over_request_rate_limit: "Too many attempts. Wait before trying again.",
  signup_disabled: "New account registration is currently disabled.",
  email_provider_disabled: "Email/password registration is currently disabled.",
  weak_password:
    "Choose a stronger password that meets the account requirements.",
  validation_failed: "Check your email address and password requirements.",
  user_already_exists:
    "Could not create an account. Check your details or try logging in.",
  email_exists:
    "Could not create an account. Check your details or try logging in.",
};

export function signupDiagnostic(
  error: { code?: unknown; name?: string; status?: number } | null | undefined,
) {
  const types = new Set([
    "AuthApiError",
    "AuthRetryableFetchError",
    "AuthUnknownError",
    "AuthInvalidCredentialsError",
  ]);
  return {
    code: new SignupError(error?.code).code,
    type: types.has(error?.name ?? "") ? error?.name : "unclassified",
    upstreamStatus:
      typeof error?.status === "number" &&
      Number.isInteger(error.status) &&
      error.status >= 0 &&
      error.status <= 599
        ? error.status
        : null,
  };
}

export class SignupError extends Error {
  code: string;
  status: number;
  constructor(providerCode: unknown) {
    const code =
      typeof providerCode === "string" && /^[a-z0-9_]{1,64}$/.test(providerCode)
        ? providerCode
        : "unknown";
    const known = Object.hasOwn(messages, code);
    super(
      (known ? messages[code] : null) ||
        "The account service could not create your account. Please try again later.",
    );
    this.code = code;
    this.status = code.startsWith("over_") ? 429 : known ? 400 : 503;
  }
}
