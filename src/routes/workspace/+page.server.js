import { requireAccount } from "../../lib/server/access.js";
import { fail } from "@sveltejs/kit";
import {
  requestFieldLabels,
  requestFieldLimit,
  styleGuideFieldLabels,
} from "../../lib/request-flow.js";
import { unavailableAction } from "../../lib/server/backend.js";

function displayFields(labels, values) {
  return Object.fromEntries(
    Object.keys(labels).map((key) => [key, values?.[key] ?? ""]),
  );
}

function validRequestId(id) {
  return typeof id === "string" && id.length <= 100 && Boolean(id.trim());
}

export async function load({ locals, url }) {
  const { role, name: userName } = requireAccount(locals);

  try {
    if (role === "client" && locals.freelancerRequests) {
      const requests = await locals.freelancerRequests.listForClient(
        locals.user.id,
      );
      return {
        role,
        userName,
        ...(url?.searchParams.get("submitted") === "1"
          ? { submitted: true }
          : {}),
        requests: requests.map((item) => {
          const accepted = item.status === "accepted";
          const name = item.brief?.projectName;
          return {
            id: item.id,
            projectName:
              (typeof name === "string" && name.trim()) || item.brief?.purpose,
            clientName: userName,
            brief: displayFields(requestFieldLabels, item.brief),
            status: accepted ? "accepted" : "pending",
            preferredFreelancerName: item.preferredFreelancer?.name,
            wireframeImages: item.wireframeImages,
            ...(accepted && {
              acceptedFreelancer: item.acceptedFreelancer,
              styleGuide: displayFields(styleGuideFieldLabels, item.styleGuide),
            }),
          };
        }),
      };
    }

    if (role === "freelancer" && locals.freelancerRequests?.listForFreelancer) {
      const { requests, detailsAvailable } =
        await locals.freelancerRequests.listForFreelancer(locals.user.id);
      return {
        role,
        userName,
        detailsAvailable,
        requests: requests.map(
          ({
            id,
            status,
            projectName,
            clientName,
            preferredFreelancerName,
            brief,
            wireframeImages,
          }) => ({
            id,
            status,
            projectName,
            clientName,
            preferredFreelancerName,
            brief: displayFields(requestFieldLabels, brief),
            wireframeImages,
          }),
        ),
      };
    }
  } catch {
    return {
      role,
      userName,
      requestLoadError: "Proposals could not be loaded. Please try again.",
    };
  }
  return { role, userName };
}

export const actions = {
  accept: async ({ locals, request }) => {
    requireAccount(locals);
    if (locals.user.role !== "freelancer") {
      return fail(403, { error: "Only freelancers can accept proposals." });
    }
    const repository = locals.freelancerRequests;
    if (!repository?.acceptForFreelancer) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    const requestId = (await request.formData()).get("requestId");
    if (!validRequestId(requestId)) {
      return fail(400, { error: "Choose a proposal to accept." });
    }
    try {
      if (!(await repository.acceptForFreelancer(locals.user.id, requestId))) {
        return fail(409, {
          error: "This proposal is no longer available to accept.",
        });
      }
    } catch {
      return fail(503, {
        error: "The proposal could not be accepted. Please try again.",
      });
    }
    return { acceptedRequestId: requestId };
  },
  saveStyleGuide: async ({ locals, request }) => {
    requireAccount(locals);
    if (locals.user.role !== "client") {
      return fail(403, { error: "Only clients can edit their style guides." });
    }
    const repository = locals.freelancerRequests;
    if (!repository?.saveStyleGuideForClient) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    const fields = await request.formData();
    const requestId = fields.get("requestId");
    if (!validRequestId(requestId)) {
      return fail(400, {
        error: "Choose a request before saving its style guide.",
      });
    }

    const guide = {};
    for (const [name, label] of Object.entries(styleGuideFieldLabels)) {
      const value = fields.get(name) ?? "";
      if (typeof value !== "string" || value.length > requestFieldLimit) {
        return fail(400, {
          styleGuideRequestId: requestId,
          error: `${label} must be ${requestFieldLimit} characters or fewer.`,
        });
      }
      guide[name] = value.trim();
    }

    try {
      if (
        !(await repository.saveStyleGuideForClient(
          locals.user.id,
          requestId,
          guide,
        ))
      ) {
        return fail(409, {
          error: "A style guide can only be saved for your accepted requests.",
        });
      }
    } catch {
      return fail(503, {
        styleGuideRequestId: requestId,
        error: "The style guide could not be saved. Please try again.",
      });
    }
    return { styleGuideRequestId: requestId, styleGuideSaved: true };
  },
};
