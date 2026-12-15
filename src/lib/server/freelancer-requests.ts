import type { RequestEvent } from "@sveltejs/kit";
import type {
  FreelancerDirectory,
  FreelancerOption,
  FreelancerRequestBrief,
} from "./contracts.ts";
import { randomUUID } from "node:crypto";
import { fail, redirect } from "@sveltejs/kit";
import {
  projectNameLimit,
  requestFieldLabels,
  requestFieldLimit,
  requestSubmittedUrl,
  requiredRequestFields,
  wireframeImageError,
  wireframeImageField,
} from "../request-flow.ts";
import { unavailableAction } from "./backend.ts";

async function selectableFreelancers(directory?: FreelancerDirectory) {
  const options = (await directory?.listSelectable()) ?? [];
  return options.map(({ id, name }) => ({ id, name }));
}

export async function loadRequestForm(directory?: FreelancerDirectory) {
  let freelancers: FreelancerOption[] = [];
  try {
    freelancers = await selectableFreelancers(directory);
  } catch {
    // The request can still be filled in without picking a freelancer.
  }
  return {
    submissionId: randomUUID(),
    freelancers,
  };
}

async function matchesImageType(image: File) {
  const header = Buffer.from(await image.slice(0, 12).arrayBuffer());
  switch (image.type) {
    case "image/png":
      return header
        .subarray(0, 8)
        .equals(Buffer.from("89504e470d0a1a0a", "hex"));
    case "image/jpeg":
      return header.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
    case "image/webp":
      return (
        header.toString("ascii", 0, 4) === "RIFF" &&
        header.toString("ascii", 8, 12) === "WEBP"
      );
    default:
      return false;
  }
}

export async function submitFreelancerRequest(
  { locals, request }: Pick<RequestEvent, "locals" | "request">,
  { requireProjectName = false } = {},
) {
  if (!locals.user) return fail(401, { needsAccount: true });
  if (locals.user.role !== "client") {
    return fail(403, {
      error: "Sign in with a client account to request a freelancer.",
    });
  }

  if (!locals.freelancerRequests) {
    const result = unavailableAction();
    return fail(result.status, result.data);
  }

  const fields = await request.formData().catch(() => null);
  if (!fields)
    return fail(400, {
      error: "The form could not be read. Please try again.",
    });
  const submissionId = fields.get("submissionId");
  if (
    typeof submissionId !== "string" ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
      submissionId,
    )
  ) {
    return fail(400, {
      error: "Reload the page and submit your request again.",
    });
  }

  const brief: Record<string, string> = {};
  if (requireProjectName) {
    const name = fields.get("projectName");
    if (typeof name !== "string" || !name.trim()) {
      return fail(400, { error: "Project name is required." });
    }
    const projectName = name.trim();
    if (projectName.length > projectNameLimit) {
      return fail(400, {
        error: `Project name must be ${projectNameLimit} characters or fewer.`,
      });
    }
    brief.projectName = projectName;
  }
  for (const [name, label] of Object.entries(requestFieldLabels)) {
    const value = fields.get(name) ?? "";
    if (typeof value !== "string" || value.length > requestFieldLimit) {
      return fail(400, {
        error: `${label} must be ${requestFieldLimit} characters or fewer.`,
      });
    }
    const text = value.trim();
    if (!text && requiredRequestFields.includes(name)) {
      return fail(400, { error: `${label} is required.` });
    }
    brief[name] = text;
  }

  const images = fields
    .getAll(wireframeImageField)
    .filter((image) => !(image instanceof File && !image.name && !image.size));
  if (images.some((image) => !(image instanceof File))) {
    return fail(400, { error: "Attach wireframes as image files." });
  }
  const imageError = wireframeImageError(images as File[]);
  if (imageError) return fail(400, { error: imageError });
  for (const image of images) {
    if (!(await matchesImageType(image as File))) {
      return fail(400, {
        error: "A wireframe image does not match its file type.",
      });
    }
  }

  const preferredId = fields.get("preferredFreelancerId") ?? "";
  if (typeof preferredId !== "string" || preferredId.length > 100) {
    return fail(400, {
      error: "Choose a registered freelancer from the list.",
    });
  }
  let preferredFreelancer: FreelancerOption | null | undefined = null;
  try {
    if (preferredId) {
      const options = await selectableFreelancers(locals.freelancerDirectory);
      preferredFreelancer = options.find(({ id }) => id === preferredId);
      if (!preferredFreelancer) {
        return fail(400, {
          error:
            "That freelancer is no longer available. Choose another freelancer or leave the choice open.",
        });
      }
    }
    await locals.freelancerRequests.createForClient(
      locals.user.id,
      submissionId,
      brief as FreelancerRequestBrief,
      {
        preferredFreelancer: preferredFreelancer ?? null,
        wireframeImages: images as File[],
      },
    );
  } catch {
    return fail(503, {
      error: "Your request could not be saved. Please try again.",
    });
  }
  redirect(303, requestSubmittedUrl);
}
