import { test } from "node:test";
import assert from "node:assert/strict";
import { actions, load } from "../src/routes/register/+page.server.js";

const details = {
  name: "Test Client",
  email: "client@example.com",
  password: "not-a-real-password",
};
function event(
  fields = details,
  registerClient = async () => "signed-in",
  path = "/register",
) {
  return {
    url: new URL(path, "http://localhost"),
    locals: { accountAuth: { registerClient } },
    request: new Request("http://localhost/register", {
      method: "POST",
      body: fields instanceof FormData ? fields : new URLSearchParams(fields),
    }),
  };
}

for (const [label, fields, key] of [
  ["blank name", { ...details, name: "   " }, "name"],
  ["long name", { ...details, name: "x".repeat(101) }, "name"],
  ["invalid email", { ...details, email: "not-an-email" }, "email"],
  [
    "email with whitespace",
    { ...details, email: "bad email@example.com" },
    "email",
  ],
  ["long email", { ...details, email: "x".repeat(255) }, "email"],
  ["short password", { ...details, password: "short" }, "password"],
  ["blank password", { ...details, password: "        " }, "password"],
  ["long password", { ...details, password: "x".repeat(1025) }, "password"],
]) {
  test(`public registration rejects ${label} before contacting auth`, async () => {
    let calls = 0;
    const result = await actions.default(
      event(fields, async () => {
        calls++;
        return "signed-in";
      }),
    );
    assert.equal(result.status, 400);
    assert.ok(result.data.errors[key]);
    assert.equal(calls, 0);
    assert.equal("password" in result.data.values, false);
    assert.equal("password" in result.data, false);
  });
}

test("multipart files cannot be used as registration text fields", async () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(details)) form.set(key, value);
  form.set("name", new File(["injected"], "name.txt"));
  const result = await actions.default(event(form));
  assert.equal(result.status, 400);
  assert.ok(result.data.errors.name);
});

test("registration trims values and never forwards arbitrary privileges", async () => {
  for (const role of ["client", "freelancer"]) {
    let calls = 0;
    const register = async (input) => {
      calls++;
      assert.deepEqual(input, { ...details, returnTo: "/workspace" });
      return "signed-in";
    };
    const e = event(
      {
        ...details,
        name: " Test Client ",
        email: " client@example.com ",
        role,
        userId: "other-account",
        invitation: "untrusted",
        metadata: '{"role":"admin"}',
      },
      register,
      "/register?role=developer&returnTo=https://attacker.example",
    );
    if (role === "freelancer") {
      e.locals.accountAuth.registerFreelancer = register;
      e.locals.accountAuth.registerClient = async () =>
        assert.fail("Wrong account type");
    } else {
      e.locals.accountAuth.registerFreelancer = async () =>
        assert.fail("Wrong account type");
    }
    await assert.rejects(actions.default(e), {
      status: 303,
      location: "/workspace",
    });
    assert.equal(calls, 1);
  }
});

test("unsupported roles are rejected before contacting either provider", async () => {
  for (const role of ["developer", "admin", "", "constructor"]) {
    const e = event({ ...details, role }, async () =>
      assert.fail("Unexpected signup"),
    );
    e.locals.accountAuth.registerFreelancer = async () =>
      assert.fail("Unexpected signup");
    const result = await actions.default(e);
    assert.equal(result.status, 400);
    assert.match(result.data.error, /Choose a client or freelancer/);
  }
});

test("freelancer selection survives validation errors and unavailable account types", async () => {
  const result = await actions.default(
    event({ ...details, role: "freelancer", email: "invalid" }),
  );
  assert.equal(result.status, 400);
  assert.equal(result.data.values.role, "freelancer");
  assert.ok(result.data.errors.email);
  const unavailable = await actions.default(
    event({ ...details, role: "freelancer" }),
  );
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.data.values.role, "freelancer");
});

test("registration reports rejection without returning the password", async () => {
  const result = await actions.default(event(details, async () => "rejected"));
  assert.equal(result.status, 400);
  assert.match(result.data.error, /already have an account/);
  assert.deepEqual(result.data.values, {
    name: details.name,
    email: details.email,
    role: "client",
  });
  assert.ok(!JSON.stringify(result.data).includes(details.password));
});

test("provider exceptions produce recoverable feedback without leaking secrets", async () => {
  const result = await actions.default(
    event(details, async () => {
      throw new Error("secret-provider-detail " + details.password);
    }),
  );
  assert.equal(result.status, 503);
  assert.match(result.data.error, /try again later/);
  assert.ok(!JSON.stringify(result.data).includes("secret-provider-detail"));
  assert.ok(!JSON.stringify(result.data).includes(details.password));
});

test("email confirmation stays pending rather than reporting a signed-in account", async () => {
  assert.deepEqual(
    await actions.default(event(details, async () => "confirmation-required")),
    {
      confirmationRequired: true,
    },
  );
});

test("registration refuses unavailable auth without creating a false account", async () => {
  const e = event();
  e.locals = {};
  assert.equal(load(e).accountsAvailable, false);
  assert.equal((await actions.default(e)).status, 503);
});

test("a signed-in user cannot create a second account through a forged POST", async () => {
  let calls = 0;
  const e = event(details, async () => {
    calls++;
    return "signed-in";
  });
  e.locals.user = { id: "existing", role: "client" };
  assert.equal((await actions.default(e)).status, 409);
  assert.equal(calls, 0);
});

test("malformed form bodies receive clear feedback", async () => {
  const e = event();
  e.request = new Request("http://localhost/register", {
    method: "POST",
    body: "not form data",
  });
  const result = await actions.default(e);
  assert.equal(result.status, 400);
  assert.match(result.data.error, /form could not be read/);
});
