import type { RequestEvent } from "@sveltejs/kit";
import { requireAccount } from "../../lib/server/access.ts";
import { fail, error } from "@sveltejs/kit";
import {
  requestFieldLabels,
  requestFieldLimit,
  styleGuideFieldLabels,
} from "../../lib/request-flow.ts";
import { unavailableAction } from "../../lib/server/backend.ts";

function displayFields(labels: Record<string, string>, values?: object | null) {
  return Object.fromEntries(
    Object.keys(labels).map((key) => [
      key,
      (values as Record<string, string> | null)?.[key] ?? "",
    ]),
  );
}

function validRequestId(id: unknown): id is string {
  return typeof id === "string" && id.length <= 100 && Boolean(id.trim());
}

export async function load(event: RequestEvent) {
  requireAccount(event.locals);
  try {
    return await loadWorkspace(event);
  } catch {
    error(503, "Proposals could not be loaded. Please try again.");
  }
}
async function loadWorkspace({ locals }: RequestEvent) {
  const user = requireAccount(locals);
  const { role, name: userName } = user;

  if (role === "client" && locals.freelancerRequests) {
    const requests = await locals.freelancerRequests.listForClient(user.id);
    return {
      role,
      userName,
      requests: requests.map((item) => {
        const accepted = item.status === "accepted";
        const name = item.brief?.projectName;
        return {
          id: item.id,
          projectName:
            (typeof name === "string" && name.trim()) || item.brief?.purpose,
          clientName: userName,
          brief: displayFields(requestFieldLabels, item.brief),
          status: accepted ? ("accepted" as const) : ("pending" as const),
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
      await locals.freelancerRequests.listForFreelancer(user.id);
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

  return { role, userName };
}

export const actions = {
  accept: async ({ locals, request }: RequestEvent) => {
    const user = requireAccount(locals);
    if (user.role !== "freelancer") {
      return fail(403, { error: "Only freelancers can accept proposals." });
    }
    const repository = locals.freelancerRequests;
    if (!repository?.acceptForFreelancer) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    const fields = await request.formData().catch(() => null);
    if (!fields)
      return fail(400, {
        error: "The form could not be read. Please try again.",
      });
    const requestId = fields.get("requestId");
    if (!validRequestId(requestId)) {
      return fail(400, { error: "Choose a proposal to accept." });
    }
    try {
      if (!(await repository.acceptForFreelancer(user.id, requestId))) {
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
  saveStyleGuide: async ({ locals, request }: RequestEvent) => {
    const user = requireAccount(locals);
    if (user.role !== "client") {
      return fail(403, { error: "Only clients can edit their style guides." });
    }
    const repository = locals.freelancerRequests;
    if (!repository?.saveStyleGuideForClient) {
      const result = unavailableAction();
      return fail(result.status, result.data);
    }

    const fields = await request.formData().catch(() => null);
    if (!fields)
      return fail(400, {
        error: "The form could not be read. Please try again.",
      });
    const requestId = fields.get("requestId");
    if (!validRequestId(requestId)) {
      return fail(400, {
        error: "Choose a request before saving its style guide.",
      });
    }

    const guide: Record<string, string> = {};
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
          user.id,
          requestId,
          guide as import("../../lib/server/contracts.ts").RequestStyleGuide,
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
