import { test } from "node:test";
import assert from "node:assert/strict";
import { actions, load } from "../src/routes/workspace/+page.server.js";
import { requestFieldLimit } from "../src/lib/request-flow.js";

test("the workspace redirects visitors without a verified user to login", async () => {
  await assert.rejects(load({ locals: { user: null } }), {
    status: 303,
    location: "/login",
  });
});

test("the workspace uses the verified account role and display name", async () => {
  for (const role of ["client", "freelancer"]) {
    assert.deepEqual(
      await load({
        locals: {
          user: { role, name: "Test Account", email: "account@example.com" },
        },
      }),
      { role, userName: "Test Account" },
    );
  }
});

test("the workspace refuses unsupported account roles", async () => {
  await assert.rejects(load({ locals: { user: { role: "unknown" } } }), {
    status: 403,
  });
});

test("only an eligible freelancer can accept and only the client can save the guide afterward", async () => {
  const client = { id: "client-1", role: "client" };
  const preferred = { id: "freelancer-1", role: "freelancer" };
  const otherFreelancer = { id: "freelancer-2", role: "freelancer" };
  const row = {
    id: "request-1",
    clientId: client.id,
    status: "pending",
    brief: {
      purpose: "Build a portfolio",
      audience: "Local employers",
      branding: "Old confidential brief data",
    },
    preferredFreelancer: { id: preferred.id, name: "Example Freelancer" },
    styleGuide: { branding: "Old confidential guide" },
  };
  const open = {
    id: "request-2",
    status: "pending",
    brief: { purpose: "Build a booking page", audience: "Local clients" },
  };
  const rows = [row, open];
  const eligible = (item, freelancerId) =>
    item.status === "pending" &&
    (!item.preferredFreelancer || item.preferredFreelancer.id === freelancerId);
  const freelancerRequests = {
    async listForClient(clientId) {
      return rows.filter((item) => item.clientId === clientId);
    },
    async listForFreelancer(freelancerId) {
      const requests = rows
        .filter(
          (item) =>
            eligible(item, freelancerId) ||
            item.acceptedFreelancer?.id === freelancerId,
        )
        .map((item) => ({
          ...item,
          projectName: item.brief.projectName || item.brief.purpose,
          clientName: "Test Client",
          preferredFreelancerName: item.preferredFreelancer?.name ?? null,
          wireframeImages: [],
        }));
      return { requests, detailsAvailable: true };
    },
    async acceptForFreelancer(freelancerId, requestId) {
      const item = rows.find((record) => record.id === requestId);
      if (!item || !eligible(item, freelancerId)) return false;
      item.status = "accepted";
      item.acceptedFreelancer = {
        id: freelancerId,
        name: "Example Freelancer",
      };
      return true;
    },
    async saveStyleGuideForClient(clientId, requestId, guide) {
      const item = rows.find((record) => record.id === requestId);
      if (!item || item.clientId !== clientId || item.status !== "accepted") {
        return false;
      }
      item.styleGuide = guide;
      return true;
    },
  };
  const locals = (user) => ({ user, freelancerRequests });
  const post = (user, requestId = row.id, fields = {}) => ({
    locals: locals(user),
    request: new Request("http://localhost/workspace", {
      method: "POST",
      body: new URLSearchParams({ requestId, ...fields }),
    }),
  });
  const getClientRequest = async () =>
    (await load({ locals: locals(client) })).requests[0];

  const pending = await getClientRequest();
  assert.equal(pending.status, "pending");
  assert.equal("styleGuide" in pending, false);
  assert.equal("branding" in pending.brief, false);
  assert.equal((await actions.saveStyleGuide(post(client))).status, 409);
  assert.equal((await actions.accept(post(client))).status, 403);
  assert.equal((await actions.accept(post(otherFreelancer))).status, 409);
  assert.deepEqual(
    (await load({ locals: locals(otherFreelancer) })).requests.map(
      ({ id }) => id,
    ),
    [open.id],
  );
  await assert.rejects(actions.accept(post(null)), {
    status: 303,
    location: "/login",
  });

  const claims = await Promise.all([
    actions.accept(post(preferred, open.id)),
    actions.accept(post(otherFreelancer, open.id)),
  ]);
  assert.equal(
    claims.filter(({ acceptedRequestId }) => acceptedRequestId === open.id)
      .length,
    1,
  );
  assert.equal(claims.filter(({ status }) => status === 409).length, 1);
  assert.deepEqual(await actions.accept(post(preferred)), {
    acceptedRequestId: row.id,
  });
  const accepted = await getClientRequest();
  assert.equal(accepted.status, "accepted");
  assert.equal(accepted.acceptedFreelancer.id, preferred.id);
  assert.deepEqual(
    (await load({ locals: locals(preferred) })).requests.find(
      ({ id }) => id === row.id,
    ),
    {
      id: row.id,
      status: "accepted",
      projectName: "Build a portfolio",
      clientName: "Test Client",
      preferredFreelancerName: "Example Freelancer",
      brief: {
        purpose: "Build a portfolio",
        audience: "Local employers",
        scope: "",
        budgetRange: "",
        timeline: "",
        referenceLinks: "",
        personas: "",
        sitemap: "",
        wireframes: "",
      },
      wireframeImages: [],
    },
  );

  assert.equal((await actions.saveStyleGuide(post(preferred))).status, 403);
  assert.equal(
    (await actions.saveStyleGuide(post({ ...client, id: "other-client" })))
      .status,
    409,
  );
  assert.equal(
    (
      await actions.saveStyleGuide(
        post(client, row.id, { branding: "x".repeat(requestFieldLimit + 1) }),
      )
    ).status,
    400,
  );
  assert.deepEqual(
    await actions.saveStyleGuide(
      post(client, row.id, { colors: "  Navy and cream  " }),
    ),
    { styleGuideRequestId: row.id, styleGuideSaved: true },
  );
  assert.deepEqual((await getClientRequest()).styleGuide, {
    branding: "",
    typography: "",
    colors: "Navy and cream",
    elements: "",
  });
});

test("proposal outages return a retryable state instead of an unhandled 500", async () => {
  for (const role of ["client", "freelancer"]) {
    const unavailable = async () => {
      throw new Error("Connection failed");
    };
    const result = await load({
      locals: {
        user: { id: "u", name: "Test", role },
        freelancerRequests: {
          listForClient: unavailable,
          listForFreelancer: unavailable,
        },
      },
    });
    assert.match(result.requestLoadError, /try again/i);
    assert.equal(result.requests, undefined);
  }
});
