import { test } from "node:test";
import assert from "node:assert/strict";
import { load, actions } from "../src/routes/projects/+page.server.js";
import { requestProvider } from "../src/lib/server/supabase.js";
import { requireProjectAccess } from "../src/lib/server/access.js";
import { mutateProject } from "../src/lib/server/projects.js";

for (const action of [load, actions.mutate]) {
  test(`projects ${action.name} rejects anonymous and unsupported roles before querying`, async () => {
    for (const [user, status] of [
      [null, 303],
      [{ id: "u", role: "admin" }, 403],
    ]) {
      await assert.rejects(
        action({
          locals: { user },
          url: new URL("https://app.example/projects"),
        }),
        { status },
      );
    }
  });
}

test("request repositories reject forged caller IDs and roles before calling Supabase", async () => {
  const client = new Proxy(
    {},
    {
      get() {
        assert.fail("Unauthorized provider call");
      },
    },
  );
  for (const user of [
    null,
    { id: "attacker", role: "client" },
    { id: "victim", role: "freelancer" },
  ]) {
    const { requests } = requestProvider(client, user);
    for (const op of [
      () => requests.createForClient("victim", "submission", {}, {}),
      () => requests.listForClient("victim"),
      () => requests.saveStyleGuideForClient("victim", "request", {}),
    ])
      await assert.rejects(async () => op(), { status: user ? 403 : 401 });
  }
  for (const user of [
    null,
    { id: "attacker", role: "freelancer" },
    { id: "victim", role: "client" },
  ]) {
    const { requests } = requestProvider(client, user);
    for (const op of [
      () => requests.listForFreelancer("victim"),
      () => requests.acceptForFreelancer("victim", "request"),
    ])
      await assert.rejects(async () => op(), { status: user ? 403 : 401 });
  }
});

test("verified request actors use RPCs that enforce ownership and atomic assignments", async () => {
  const calls = [];
  const client = {
    rpc(name, args) {
      calls.push({ name, args });
      return { data: false, error: null };
    },
  };
  const freelancer = requestProvider(client, {
    id: "f",
    role: "freelancer",
  }).requests;
  assert.equal(await freelancer.acceptForFreelancer("f", "unavailable"), false);
  const owner = requestProvider(client, { id: "c", role: "client" }).requests;
  assert.equal(
    await owner.saveStyleGuideForClient("c", "foreign", { colors: "Blue" }),
    false,
  );
  assert.deepEqual(calls, [
    { name: "accept_freelancer_request", args: { request: "unavailable" } },
    {
      name: "save_request_style_guide",
      args: { request: "foreign", guide: { colors: "Blue" } },
    },
  ]);
});

test("project guard combines ownership filters with RLS and refuses missing projects", async () => {
  const filters = [];
  const query = {
    select() {
      return this;
    },
    eq(...args) {
      filters.push(args);
      return this;
    },
    maybeSingle: async () => ({ data: null, error: null }),
  };
  const client = { from: () => query };
  await assert.rejects(
    requireProjectAccess(
      client,
      { id: "f", role: "freelancer" },
      "other-project",
      true,
    ),
    { status: 404 },
  );
  assert.deepEqual(filters, [
    ["id", "other-project"],
    ["owner_id", "f"],
  ]);
  await assert.rejects(
    requireProjectAccess(
      client,
      { id: "c", role: "client" },
      "other-project",
      true,
    ),
    { status: 403 },
  );
  query.maybeSingle = async () => ({
    data: { id: "linked-project" },
    error: null,
  });
  assert.deepEqual(
    await requireProjectAccess(
      client,
      { id: "c", role: "client" },
      "linked-project",
    ),
    { id: "linked-project" },
  );
});

test("project writes stop before mutation when the assigned project is not visible", async () => {
  const query = {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    maybeSingle: async () => ({ data: null, error: null }),
  };
  for (const kind of [
    "message",
    "message-edit",
    "task",
    "task-delete",
    "project-archive",
  ]) {
    const form = new FormData();
    form.set("kind", kind);
    form.set("project_id", "foreign");
    await assert.rejects(
      mutateProject(
        { from: () => query },
        { id: "f", role: "freelancer" },
        form,
      ),
      { status: 404 },
    );
  }
});
