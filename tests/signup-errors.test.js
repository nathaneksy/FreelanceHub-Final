import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SignupError,
  signupDiagnostic,
} from "../src/lib/server/signup-errors.js";
import { actions } from "../src/routes/register/+page.server.js";

test("signup diagnostics preserve upstream status without logging raw errors", () => {
  assert.deepEqual(
    signupDiagnostic({
      name: "AuthRetryableFetchError",
      status: 0,
      message: "secret",
      code: undefined,
    }),
    {
      code: "unknown",
      type: "AuthRetryableFetchError",
      upstreamStatus: 0,
    },
  );
  assert.deepEqual(
    signupDiagnostic({
      name: "private@email.example",
      status: "secret",
      message: "secret",
    }),
    {
      code: "unknown",
      type: "unclassified",
      upstreamStatus: null,
    },
  );
});

test("signup feedback distinguishes email delivery, disabled signups, and rate limiting", async () => {
  for (const [code, status, expected] of [
    ["email_address_not_authorized", 400, /authorized test email/],
    ["over_email_send_rate_limit", 429, /limit/],
    ["signup_disabled", 400, /registration is currently disabled/],
    ["weak_password", 400, /stronger password/],
  ]) {
    const result = await actions.default({
      locals: {
        accountAuth: {
          registerClient: async () => {
            throw new SignupError(code);
          },
        },
      },
      url: new URL("https://app.example.com/register"),
      request: new Request("https://app.example.com/register", {
        method: "POST",
        body: new URLSearchParams({
          name: "Test",
          email: "private@example.com",
          password: "PrivatePassword!",
        }),
      }),
    });
    assert.equal(result.status, status);
    assert.match(result.data.error, expected);
    assert.equal(
      JSON.stringify(result.data).includes("PrivatePassword!"),
      false,
    );
  }
});

test("unknown provider failures do not expose provider messages or imply an existing account", () => {
  const error = new SignupError("unrecognized_provider_code");
  assert.equal(error.status, 503);
  assert.equal(new SignupError("__proto__").status, 503);
  assert.match(error.message, /try again later/);
  assert.equal(
    new SignupError("email_exists").message,
    new SignupError("user_already_exists").message,
  );
  assert.equal(
    new SignupError("unsafe code containing an email").code,
    "unknown",
  );
});
