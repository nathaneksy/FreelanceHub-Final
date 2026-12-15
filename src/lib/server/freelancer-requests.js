import { randomUUID } from "node:crypto";
import { fail, redirect } from "@sveltejs/kit";
import {
  projectNameLimit,
  requestFieldLabels,
  requestFieldLimit,
  requestSubmittedUrl,
  requiredRequestFields,
  requiredProjectFields,
  wireframeImageError,
  wireframeImageField,
} from "../request-flow.js";
import { unavailableAction } from "./backend.js";

async function selectableFreelancers(directory) {
  const options = (await directory?.listSelectable()) ?? [];
  return options.map(({ id, name }) => ({ id, name }));
}

export async function loadRequestForm(directory) {
  let freelancers = [];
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

async function matchesImageType(image) {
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
  { locals, request },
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

  const fields = await request.formData();
  const values = Object.fromEntries(
    [
      "submissionId",
      "projectName",
      "preferredFreelancerId",
      ...Object.keys(requestFieldLabels),
    ].map((name) => [
      name,
      typeof fields.get(name) === "string" ? fields.get(name) : "",
    ]),
  );
  const invalid = (status, data) => fail(status, { ...data, values });
  const submissionId = fields.get("submissionId");
  if (
    typeof submissionId !== "string" ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
      submissionId,
    )
  ) {
    return invalid(400, {
      error: "Reload the page and submit your request again.",
    });
  }

  const brief = {};
  if (requireProjectName) {
    const name = fields.get("projectName");
    if (typeof name !== "string" || !name.trim()) {
      return invalid(400, { error: "Project name is required." });
    }
    const projectName = name.trim();
    if (projectName.length > projectNameLimit) {
      return invalid(400, {
        error: `Project name must be ${projectNameLimit} characters or fewer.`,
      });
    }
    brief.projectName = projectName;
  }
  for (const [name, label] of Object.entries(requestFieldLabels)) {
    const value = fields.get(name) ?? "";
    if (typeof value !== "string" || value.length > requestFieldLimit) {
      return invalid(400, {
        error: `${label} must be ${requestFieldLimit} characters or fewer.`,
      });
    }
    const text = value.trim();
    if (
      !text &&
      (requireProjectName
        ? requiredProjectFields
        : requiredRequestFields
      ).includes(name)
    ) {
      return invalid(400, { error: `${label} is required.` });
    }
    brief[name] = text;
  }

  if (brief.referenceLinks) {
    const links = brief.referenceLinks.split(/\s+/);
    if (
      links.length > 10 ||
      links.some((link) => {
        try {
          const url = new URL(link);
          return (
            !["http:", "https:"].includes(url.protocol) ||
            Boolean(url.username || url.password)
          );
        } catch {
          return true;
        }
      })
    ) {
      return invalid(400, {
        error:
          "Enter up to 10 valid HTTP or HTTPS reference links, separated by spaces or new lines.",
      });
    }
  }

  // The database limits the full JSON brief to 20,000 characters. Leave room
  // for JSONB spacing and field names rather than returning a save error.
  if (JSON.stringify(brief).length > 18000) {
    return invalid(400, {
      error:
        "Your combined project brief is too long. Shorten a few sections and try again.",
    });
  }

  const images = fields
    .getAll(wireframeImageField)
    .filter((image) => !(image instanceof File && !image.name && !image.size));
  if (images.some((image) => !(image instanceof File))) {
    return invalid(400, { error: "Attach wireframes as image files." });
  }
  const imageError = wireframeImageError(images);
  if (imageError) return invalid(400, { error: imageError });
  for (const image of images) {
    if (!(await matchesImageType(image))) {
      return invalid(400, {
        error: "A wireframe image does not match its file type.",
      });
    }
  }

  const preferredId = fields.get("preferredFreelancerId") ?? "";
  if (typeof preferredId !== "string" || preferredId.length > 100) {
    return invalid(400, {
      error: "Choose a registered freelancer from the list.",
    });
  }
  let preferredFreelancer = null;
  try {
    if (preferredId) {
      const options = await selectableFreelancers(locals.freelancerDirectory);
      preferredFreelancer = options.find(({ id }) => id === preferredId);
      if (!preferredFreelancer) {
        return invalid(400, {
          error:
            "That freelancer is no longer available. Choose another freelancer or leave the choice open.",
        });
      }
    }
    await locals.freelancerRequests.createForClient(
      locals.user.id,
      submissionId,
      brief,
      { preferredFreelancer, wireframeImages: images },
    );
  } catch {
    return invalid(503, {
      error: "Your request could not be saved. Please try again.",
    });
  }
  redirect(303, requestSubmittedUrl);
}
