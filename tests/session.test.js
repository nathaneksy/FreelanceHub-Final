import { test } from "node:test";
import assert from "node:assert/strict";
import { bindBackend } from "../src/lib/server/session.js";
import { verifiedAccount } from "../src/lib/server/supabase.js";
import { GET as callback } from "../src/routes/auth/callback/+server.js";
import { POST as logout } from "../src/routes/logout/+server.js";
const settings = {
  PUBLIC_SUPABASE_URL: "https://project.supabase.co",
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
};
function provider(role = "client") {
  return {
    auth: {
      getUser: async () => ({
        data: {
          user: {
            id: "verified",
            email: "test@example.com",
            user_metadata: { role: "admin" },
          },
        },
        error: null,
      }),
      exchangeCodeForSession: async () => ({ error: null }),
      signOut: async () => ({ error: null }),
    },
    from: () => ({
      select() {
        return this;
      },
      eq() {
        return this;
      },
      single: async () => ({
        data: { id: "verified", name: "Person", role },
        error: null,
      }),
    }),
  };
}
function event() {
  return {
    locals: {},
    url: new URL("https://app.example/auth/callback?code=example"),
    cookies: { getAll: () => [], set() {}, get() {}, delete() {} },
  };
}

test("session binding clears stale identity and rejects partial configuration", async () => {
  const e = event();
  e.locals = { user: { id: "stale" }, supabase: {}, accountAuth: {} };
  await bindBackend(e, {}, () => assert.fail("Unexpected connection"));
  assert.deepEqual(e.locals, { user: null });
  await assert.rejects(
    bindBackend(e, { PUBLIC_SUPABASE_URL: settings.PUBLIC_SUPABASE_URL }),
    /Both Supabase/,
  );
});

test("session binding trusts verified profile, and expired sessions remain anonymous", async () => {
  const e = event(),
    client = provider();
  await bindBackend(e, settings, () => client);
  assert.equal(e.locals.user.role, "client");
  assert.equal(typeof e.locals.accountAuth.registerClient, "function");
  client.auth.getUser = async () => ({
    data: { user: null },
    error: new Error("Expired"),
  });
  await bindBackend(e, settings, () => client);
  assert.equal(e.locals.user, null);
  await assert.rejects(e.locals.freelancerRequests.listForClient("verified"), {
    status: 401,
  });
  assert.equal(await verifiedAccount(provider("admin")), null);
});

test("callback exchanges code, verifies identity and consumes only a safe destination", async () => {
  for (const [role, next, destination] of [
    ["client", "/#freelancer-request", "/#freelancer-request"],
    ["freelancer", "/#freelancer-request", "/workspace"],
    ["client", "https://attacker.example", "/workspace"],
  ]) {
    const e = event();
    e.locals.supabase = provider(role);
    let exchanged = false,
      deleted = false;
    e.locals.supabase.auth.exchangeCodeForSession = async (code) => {
      assert.equal(code, "example");
      exchanged = true;
      return { error: null };
    };
    e.cookies.get = () => next;
    e.cookies.delete = (name, options) => {
      assert.equal(name, "fh_auth_return_to");
      assert.deepEqual(options, { path: "/" });
      deleted = true;
    };
    await assert.rejects(callback(e), { status: 303, location: destination });
    assert.equal(exchanged, true);
    assert.equal(deleted, true);
  }
});

test("failed, missing or expired callback credentials cannot enter a private route", async () => {
  for (const mode of ["missing", "invalid", "expired"]) {
    const e = event();
    e.locals.supabase = provider();
    if (mode === "missing") e.url.search = "";
    if (mode === "invalid")
      e.locals.supabase.auth.exchangeCodeForSession = async () => ({
        error: new Error("Invalid code"),
      });
    if (mode === "expired")
      e.locals.supabase.auth.getUser = async () => ({
        data: { user: null },
        error: new Error("Expired"),
      });
    await assert.rejects(callback(e), {
      status: 303,
      location: "/login?confirmation=failed",
    });
  }
});

test("logout returns home, account switching returns to login, and failure stays an error", async () => {
  const calls = [];
  const e = event();
  e.locals.supabase = provider();
  e.locals.supabase.auth.signOut = async (options) => {
    calls.push(options);
    return { error: null };
  };
  e.url = new URL("https://app.example/logout");
  await assert.rejects(logout(e), { status: 303, location: "/" });
  e.url.searchParams.set("intent", "switch-account");
  await assert.rejects(logout(e), { status: 303, location: "/login" });
  assert.deepEqual(calls, [undefined, { scope: "local" }]);
  e.locals.supabase.auth.signOut = async () => ({
    error: new Error("Provider unavailable"),
  });
  await assert.rejects(logout(e), { status: 503 });
});

test("identity lookup rejects a mismatched database profile", async () => {
  const client = provider();
  client.from = () => ({
    select() {
      return this;
    },
    eq() {
      return this;
    },
    single: async () => ({
      data: { id: "someone-else", role: "client" },
      error: null,
    }),
  });
  assert.equal(await verifiedAccount(client), null);
});
