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

test("freelancer proposals use summaries only when the full RPC is missing", async () => {
  const calls = [];
  let code = "PGRST202";
  const { requests } = requestProvider(
    {
      rpc(name) {
        calls.push(name);
        return name === "freelancer_proposals"
          ? { data: null, error: { code } }
          : {
              data: [
                {
                  id: "proposal",
                  status: "pending",
                  purpose: "Appointment booking",
                  audience: "Local customers",
                },
              ],
              error: null,
            };
      },
    },
    { id: "f", role: "freelancer" },
  );
  assert.deepEqual(await requests.listForFreelancer("f"), {
    detailsAvailable: false,
    requests: [
      {
        id: "proposal",
        status: "pending",
        projectName: "Appointment booking",
        clientName: null,
        preferredFreelancerName: null,
        brief: { purpose: "Appointment booking", audience: "Local customers" },
        wireframeImages: [],
      },
    ],
  });
  assert.deepEqual(calls, [
    "freelancer_proposals",
    "freelancer_request_summaries",
  ]);

  code = "42501";
  calls.length = 0;
  await assert.rejects(requests.listForFreelancer("f"), {
    message: "Database operation failed",
    cause: { code: "42501" },
  });
  assert.deepEqual(calls, ["freelancer_proposals"]);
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

test("project edits save editable details and ignore submitted fixed fields", async () => {
  const filters = [];
  let payload;
  const query = {
    update(values) {
      payload = values;
      return this;
    },
    eq(...args) {
      filters.push(args);
      return this;
    },
    select() {
      return this;
    },
    single: async () => ({ data: { id: "project-1" }, error: null }),
  };
  const fields = new FormData();
  for (const [field, value] of Object.entries({
    kind: "project-edit",
    id: "project-1",
    status: "In progress",
    progress: "25",
    deadline: "2026-12-20",
    client_id: "another-client",
    name: "Changed title",
    description: "Changed description",
  }))
    fields.set(field, value);

  assert.equal(
    await mutateProject(
      {
        from(table) {
          assert.equal(table, "projects");
          return query;
        },
      },
      { id: "freelancer-1", role: "freelancer" },
      fields,
    ),
    "/projects?project=project-1",
  );
  assert.deepEqual(payload, {
    deadline: "2026-12-20",
    status: "In progress",
    progress: 25,
  });
  assert.deepEqual(filters, [
    ["id", "project-1"],
    ["owner_id", "freelancer-1"],
  ]);
});
