import { test } from "node:test";
import assert from "node:assert/strict";
import { actions as login } from "../src/routes/login/+page.server.ts";
import { actions as projects } from "../src/routes/projects/+page.server.ts";
import { load as workspace } from "../src/routes/workspace/+page.server.ts";
import { mutateProject } from "../src/lib/server/projects.ts";

test("sign-in provider outages return recoverable feedback without leaking provider details", async () => {
  const result = await login.default({
    locals: {
      accountAuth: {
        signIn: async () => {
          throw new Error("private provider detail");
        },
      },
    },
    request: new Request("http://localhost/login", {
      method: "POST",
      body: new URLSearchParams({
        email: "qa@example.com",
        password: "PrivatePassword!",
      }),
    }),
    url: new URL("http://localhost/login"),
  });
  assert.equal(result.status, 503);
  assert.match(result.data.error, /temporarily unavailable/);
  assert.doesNotMatch(
    JSON.stringify(result.data),
    /private provider|PrivatePassword/,
  );
});
test("malformed project forms receive validation feedback before database access", async () => {
  const result = await projects.mutate({
    locals: { user: { id: "owner", role: "freelancer" } },
    request: new Request("http://localhost/projects", {
      method: "POST",
      body: "not a form",
      headers: { "content-type": "application/json" },
    }),
  });
  assert.equal(result.status, 400);
});
test("proposal loading reports a service outage instead of an unhandled 500", async () => {
  await assert.rejects(
    workspace({
      locals: {
        user: { id: "owner", role: "freelancer", name: "Owner" },
        freelancerRequests: {
          listForFreelancer: async () => {
            throw new Error("private database detail");
          },
        },
      },
    }),
    (error) =>
      error.status === 503 && !error.body.message.includes("private database"),
  );
});
test("project text validation rejects files before making database changes", async () => {
  const form = new FormData();
  form.set("kind", new File(["bad"], "kind.txt"));
  await assert.rejects(
    mutateProject({}, { id: "owner", role: "freelancer" }, form),
    (error) => error.status === 400,
  );
});
