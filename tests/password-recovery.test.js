import { test } from "node:test";
import assert from "node:assert/strict";
import { actions as forgot } from "../src/routes/forgot-password/+page.server.js";
import { actions as reset } from "../src/routes/reset-password/+page.server.js";
import { GET as callback } from "../src/routes/auth/callback/+server.js";
import { recoveryCookie } from "../src/lib/server/password-recovery.js";

const user = { id: "account", role: "client" };
const password = "New example password";

function post(path, fields) {
  const url = new URL(path, "https://app.example");
  return {
    url,
    request: new Request(url, {
      method: "POST",
      body: new URLSearchParams(fields),
    }),
  };
}

test("forgot password requests use the configured callback and return the same result for provider errors", async () => {
  const calls = [];
  const auth = {
    resetPasswordForEmail: async (...args) => {
      calls.push(args);
      return { error: { code: "user_not_found" } };
    },
  };
  const locals = { supabase: { auth } };
  assert.deepEqual(
    await forgot.default({
      ...post("/forgot-password", { email: " member@example.com " }),
      locals,
    }),
    { submitted: true },
  );
  assert.equal(
    (
      await forgot.default({
        ...post("/forgot-password", { email: "invalid" }),
        locals,
      })
    ).status,
    400,
  );
  assert.deepEqual(calls, [
    [
      "member@example.com",
      {
        redirectTo: "https://app.example/auth/callback",
      },
    ],
  ]);
});

test("only a verified PKCE recovery callback records the reset session", async () => {
  const auth = {
    exchangeCodeForSession: async (code, options) => {
      assert.equal(code, "email-code");
      assert.deepEqual(options, { flowId: "flow-from-link" });
      return {
        data: {
          redirectType: "recovery",
          session: { access_token: "recovery-token" },
        },
      };
    },
    getUser: async () => ({ data: { user } }),
    getClaims: async (jwt) => {
      assert.equal(jwt, "recovery-token");
      return {
        data: { claims: { sub: user.id, session_id: "recovery-session" } },
      };
    },
  };
  let assigned;
  await assert.rejects(
    callback({
      url: new URL(
        "https://app.example/auth/callback?code=email-code&sb_flow_id=flow-from-link",
      ),
      locals: {
        supabase: {
          auth,
          from: () => ({
            select() {
              return this;
            },
            eq() {
              return this;
            },
            single: async () => ({ data: user }),
          }),
        },
      },
      cookies: {
        set: (...args) => {
          assigned = args;
        },
      },
    }),
    { status: 303, location: "/reset-password" },
  );
  assert.equal(assigned[0], recoveryCookie);
  assert.equal(assigned[1], "recovery-session");
  assert.equal(assigned[2].path, "/reset-password");
  assert.equal(assigned[2].httpOnly, true);
  assert.equal(assigned[2].secure, true);
});

test("password reset checks confirmation and the current recovery session before updating", async () => {
  let currentSession = "different-session";
  let cookieValue = "recovery-session";
  const calls = [];
  const locals = {
    user,
    supabase: {
      auth: {
        getClaims: async () => ({
          data: { claims: { sub: user.id, session_id: currentSession } },
        }),
        updateUser: async (update) => {
          calls.push(update);
          return { error: null };
        },
      },
    },
  };
  const cookies = {
    get: () => cookieValue,
    delete(name, options) {
      assert.equal(name, recoveryCookie);
      assert.deepEqual(options, { path: "/reset-password" });
      cookieValue = undefined;
    },
  };
  const submit = (confirmPassword) =>
    reset.default({
      ...post("/reset-password", { password, confirmPassword }),
      locals,
      cookies,
    });
  assert.equal((await submit(password)).status, 403);
  currentSession = cookieValue;
  assert.equal((await submit("different password")).status, 400);
  assert.deepEqual(calls, []);
  assert.deepEqual(await submit(password), { updated: true });
  assert.equal((await submit(password)).status, 403);
  assert.deepEqual(calls, [{ password }]);
});
