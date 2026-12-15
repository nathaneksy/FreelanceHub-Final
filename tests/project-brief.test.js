import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { actions } from "../src/routes/projects/+page.server.js";
import { requestSubmittedUrl } from "../src/lib/request-flow.js";

const fields = {
  submissionId: randomUUID(),
  projectName: "Client portal",
  purpose: "Reduce scheduling calls",
  scope: "Booking form and appointment history",
  budgetRange: "USD 2,000–3,000",
  timeline: "Six weeks",
  audience: "Returning clients",
  referenceLinks: "https://example.com/reference\nhttp://example.org/design",
  preferredFreelancerId: "freelancer",
};

function submission(values, save = async () => {}) {
  return {
    locals: {
      user: { id: "verified-client", role: "client" },
      freelancerDirectory: {
        listSelectable: async () => [{ id: "freelancer", name: "Freelancer" }],
      },
      freelancerRequests: { createForClient: save },
    },
    request: new Request("http://localhost/projects?/request", {
      method: "POST",
      body: new URLSearchParams(values),
    }),
  };
}

test("project briefs require planning fields and preserve entered values on correction", async () => {
  for (const field of [
    "projectName",
    "purpose",
    "scope",
    "budgetRange",
    "timeline",
    "audience",
  ]) {
    const values = { ...fields, [field]: "   " };
    const outcome = await actions.request(
      submission(values, () => assert.fail("Must not save invalid data")),
    );
    assert.equal(outcome.status, 400);
    assert.match(outcome.data.error, /required/);
    for (const [key, value] of Object.entries(values))
      assert.equal(outcome.data.values[key], value);
  }
});

test("reference links reject unsafe schemes, credentials and excessive links", async () => {
  for (const referenceLinks of [
    "javascript:alert(1)",
    "ftp://example.com",
    "https://user:password@example.com",
    "not a url",
    Array(11).fill("https://example.com").join("\n"),
  ]) {
    const outcome = await actions.request(
      submission({ ...fields, referenceLinks }),
    );
    assert.equal(outcome.status, 400);
    assert.match(outcome.data.error, /reference links/);
    assert.equal(outcome.data.values.referenceLinks, referenceLinks);
  }
});

test("project brief is saved for the verified account and redirects to confirmation", async () => {
  let saved;
  await assert.rejects(
    actions.request(
      submission({ ...fields, clientId: "forged-client" }, async (...args) => {
        saved = args;
      }),
    ),
    { status: 303, location: requestSubmittedUrl },
  );
  assert.equal(saved[0], "verified-client");
  assert.equal(saved[1], fields.submissionId);
  for (const key of [
    "projectName",
    "purpose",
    "scope",
    "budgetRange",
    "timeline",
    "referenceLinks",
  ])
    assert.equal(saved[2][key], fields[key]);
  assert.equal(saved[2].clientId, undefined);
  assert.equal(saved[3].preferredFreelancer.id, "freelancer");
});

test("save failures keep the submission ID, text and freelancer choice for retry", async () => {
  const outcome = await actions.request(
    submission(fields, async () => {
      throw new Error("Offline");
    }),
  );
  assert.equal(outcome.status, 503);
  for (const [key, value] of Object.entries(fields))
    assert.equal(outcome.data.values[key], value);
});

test("overlong individual and combined briefs fail before database saving", async () => {
  for (const values of [
    { ...fields, scope: "x".repeat(3001) },
    {
      ...fields,
      ...Object.fromEntries(
        [
          "purpose",
          "scope",
          "budgetRange",
          "timeline",
          "audience",
          "personas",
          "sitemap",
        ].map((key) => [key, "x".repeat(3000)]),
      ),
    },
  ]) {
    const outcome = await actions.request(
      submission(values, () => assert.fail("Must not save oversized data")),
    );
    assert.equal(outcome.status, 400);
    assert.equal(outcome.data.values.projectName, fields.projectName);
  }
});
