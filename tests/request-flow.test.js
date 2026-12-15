import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  actions as requestActions,
  load as loadHomepage,
} from "../src/routes/+page.server.js";
import { actions as loginActions } from "../src/routes/login/+page.server.js";
import { actions as projectActions } from "../src/routes/projects/+page.server.js";
import { actions as registerActions } from "../src/routes/register/+page.server.js";
import { load as loadWorkspace } from "../src/routes/workspace/+page.server.js";
import {
  requestAccountUrl,
  requestDraftUrl,
  requestSubmittedUrl,
} from "../src/lib/request-flow.js";

const client = { id: "client-1", role: "client" };
const credentials = { email: "client@example.com", password: "test-password" };

function post(path, fields, locals) {
  const url = new URL(path, "http://localhost");
  return {
    url,
    locals,
    request: new Request(url, {
      method: "POST",
      body: fields instanceof FormData ? fields : new URLSearchParams(fields),
    }),
  };
}

test("successful client login returns to the draft and rejects other destinations", async () => {
  const accountAuth = {
    signIn: async (input) => {
      assert.deepEqual(input, credentials);
      return client;
    },
  };

  await assert.rejects(
    loginActions.default(
      post(requestAccountUrl("/login"), credentials, { accountAuth }),
    ),
    { status: 303, location: requestDraftUrl },
  );
  await assert.rejects(
    loginActions.default(
      post("/login?returnTo=https://example.com", credentials, { accountAuth }),
    ),
    { status: 303, location: "/projects" },
  );
  await assert.rejects(
    loginActions.default(
      post(requestAccountUrl("/login"), credentials, {
        accountAuth: {
          signIn: async () => ({ ...client, role: "freelancer" }),
        },
      }),
    ),
    { status: 303, location: "/projects" },
  );
});

test("client registration passes the safe draft destination to the account service", async () => {
  const details = { ...credentials, name: "Test Client" };
  const accountAuth = {
    registerClient: async (input) => {
      assert.deepEqual(input, { ...details, returnTo: requestDraftUrl });
      return "signed-in";
    },
  };
  const path = requestAccountUrl("/register");
  await assert.rejects(
    registerActions.default(post(path, details, { accountAuth })),
    { status: 303, location: requestDraftUrl },
  );
  const confirmation = await registerActions.default(
    post(path, details, {
      accountAuth: { registerClient: async () => "confirmation-required" },
    }),
  );
  assert.deepEqual(confirmation, { confirmationRequired: true });
});

test("a validated request is saved under the verified client and appears in their workspace", async () => {
  const saved = new Map();
  const freelancerRequests = {
    async createForClient(clientId, id, brief, options) {
      const key = clientId + "/" + id;
      if (!saved.has(key)) saved.set(key, { id, brief, options });
    },
    async listForClient(clientId) {
      return [...saved.entries()]
        .filter(([key]) => key.startsWith(clientId + "/"))
        .map(([, row]) => row);
    },
  };
  const fields = {
    submissionId: randomUUID(),
    purpose: "  Online booking  ",
    audience: "Local customers",
    wireframes: "Homepage with a booking button.",
    preferredFreelancerId: "freelancer-1",
    branding: "Legacy style guide draft text",
    clientId: "client-2",
  };
  const freelancerDirectory = {
    listSelectable: async () => [
      {
        id: "freelancer-1",
        name: "Example Freelancer",
        email: "private@example.com",
      },
    ],
  };
  const locals = { user: client, freelancerRequests, freelancerDirectory };
  const home = await loadHomepage({ locals });
  assert.deepEqual(home.freelancers, [
    { id: "freelancer-1", name: "Example Freelancer" },
  ]);
  const multipart = (input, image) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(input)) form.set(key, value);
    form.set("wireframeImages", image);
    return form;
  };
  const wireframe = new File(
    [
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X8V8sAAAAASUVORK5CYII=",
        "base64",
      ),
    ],
    "homepage.png",
    { type: "image/png" },
  );

  const invalid = await requestActions.request(
    post("/?/request", { ...fields, purpose: "   " }, locals),
  );
  assert.equal(invalid.status, 400);

  const freelancer = { id: "freelancer-1", role: "freelancer" };
  const forbidden = await requestActions.request(
    post("/?/request", fields, { ...locals, user: freelancer }),
  );
  assert.equal(forbidden.status, 403);
  const unavailable = await requestActions.request(
    post(
      "/?/request",
      { ...fields, preferredFreelancerId: "unlisted" },
      locals,
    ),
  );
  assert.equal(unavailable.status, 400);
  const disguisedImage = await requestActions.request(
    post(
      "/?/request",
      multipart(
        fields,
        new File(["not a PNG"], "wrong.png", { type: "image/png" }),
      ),
      locals,
    ),
  );
  assert.equal(disguisedImage.status, 400);

  for (const input of [fields, { ...fields, purpose: "Retry" }]) {
    await assert.rejects(
      requestActions.request(
        post("/?/request", multipart(input, wireframe), locals),
      ),
      { status: 303, location: requestSubmittedUrl },
    );
  }

  const { requests } = await loadWorkspace({ locals });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].id, fields.submissionId);
  assert.equal(requests[0].brief.purpose, "Online booking");
  assert.equal(requests[0].brief.wireframes, fields.wireframes);
  assert.equal(requests[0].brief.branding, undefined);
  assert.equal(requests[0].status, "pending");
  const { options } = saved.get(client.id + "/" + fields.submissionId);
  assert.deepEqual(options.preferredFreelancer, {
    id: "freelancer-1",
    name: "Example Freelancer",
  });
  assert.equal(options.wireframeImages[0].name, wireframe.name);
  assert.deepEqual(
    await options.wireframeImages[0].bytes(),
    await wireframe.bytes(),
  );
  const otherWorkspace = await loadWorkspace({
    locals: { ...locals, user: { ...client, id: "client-2" } },
  });
  assert.deepEqual(otherWorkspace.requests, []);
  assert.deepEqual(
    await loadWorkspace({
      locals: { ...locals, user: { ...freelancer, name: "Test Freelancer" } },
    }),
    { role: "freelancer", userName: "Test Freelancer" },
  );

  const projectRequestPath = "/projects?/request&view=projects";
  const dashboardFields = {
    ...fields,
    submissionId: randomUUID(),
    scope: "Bookings and client portal",
    budgetRange: "USD 2,000–3,000",
    timeline: "Within six weeks",
    referenceLinks: "https://example.com/reference",
  };
  for (const [projectName, error] of [
    ["   ", "Project name is required."],
    ["x".repeat(201), "Project name must be 200 characters or fewer."],
  ]) {
    const result = await projectActions.request(
      post(projectRequestPath, { ...dashboardFields, projectName }, locals),
    );
    assert.equal(result.status, 400);
    assert.equal(result.data.error, error);
  }
  assert.equal(saved.size, 1);
  await assert.rejects(
    projectActions.request(
      post(
        projectRequestPath,
        { ...dashboardFields, projectName: "  Booking portal  " },
        locals,
      ),
    ),
    { status: 303, location: requestSubmittedUrl },
  );
  assert.equal(
    saved.get(client.id + "/" + dashboardFields.submissionId).brief.projectName,
    "Booking portal",
  );
  assert.equal(
    saved.get(client.id + "/" + fields.submissionId).brief.projectName,
    undefined,
  );
});
