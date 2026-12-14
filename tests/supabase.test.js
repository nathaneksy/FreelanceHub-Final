import { test } from "node:test";
import assert from "node:assert/strict";
import {
  verifiedAccount,
  accountProvider,
  configured,
  makeClient,
} from "../src/lib/server/supabase.js";
import { mutateProject } from "../src/lib/server/projects.js";
test("Supabase client rejects API endpoint URLs before making requests", () => {
  assert.throws(
    () =>
      makeClient(
        {},
        {
          PUBLIC_SUPABASE_URL: "https://project.supabase.co/rest/v1/",
          PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-key",
        },
      ),
    /project base URL/,
  );
});
test("verified identity uses Auth verification and database role rather than editable metadata", async () => {
  const profile = { id: "verified", name: "Client", role: "client" };
  const q = {
    select() {
      return this;
    },
    eq(column, id) {
      assert.equal(id, "verified");
      return this;
    },
    single: async () => ({ data: profile, error: null }),
  };
  const client = {
    auth: {
      getUser: async () => ({
        data: {
          user: {
            id: "verified",
            email: "client@example.com",
            user_metadata: { role: "freelancer" },
          },
        },
        error: null,
      }),
    },
    from: () => q,
  };
  assert.equal((await verifiedAccount(client)).role, "client");
  client.auth.getUser = async () => ({
    data: { user: null },
    error: new Error("Expired"),
  });
  assert.equal(await verifiedAccount(client), null);
});
test("signup preserves roles and confirmation destination while missing config stays disabled", async () => {
  const captures = [];
  const cookies = [];
  const provider = accountProvider(
    {
      auth: {
        signUp: async (input) => {
          captures.push(input);
          return { data: { session: null }, error: null };
        },
      },
    },
    "https://app.example.com",
    { set: (...args) => cookies.push(args) },
  );
  const fields = {
    name: "Person",
    email: "person@example.com",
    password: "ExamplePassword!",
    returnTo: "/#freelancer-request",
  };
  assert.equal(await provider.registerClient(fields), "confirmation-required");
  await provider.registerFreelancer({ ...fields, returnTo: "/projects" });
  assert.equal(captures[0].options.data.role, "client");
  assert.equal(captures[1].options.data.role, "freelancer");
  assert.equal(
    captures[0].options.emailRedirectTo,
    "https://app.example.com/auth/callback",
  );
  assert.equal(cookies[0][1], "/#freelancer-request");
  assert.equal(cookies[0][2].httpOnly, true);
  assert.equal(cookies[1][1], "/projects");
  assert.equal(configured({}), false);
});
test("client cannot reach owner-only project mutations by changing form values", async () => {
  const form = new FormData();
  form.set("kind", "client");
  form.set("name", "Injected");
  await assert.rejects(
    mutateProject({}, { id: "client", role: "client" }, form),
    { status: 403 },
  );
});
