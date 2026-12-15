export const dashboardUrl = "/projects";
export const requestDraftUrl = "/#freelancer-request";
export const requestSubmittedUrl = "/workspace?submitted=1#requests";
export const requestFieldLimit = 3000;
export const projectNameLimit = 200;
export const wireframeImageLimit = 2;
export const wireframeImageSize = 750 * 1024;
export const wireframeImageTypes = ["image/png", "image/jpeg", "image/webp"];
export const wireframeImageField = "wireframeImages";

export function wireframeImageError(images) {
  if (images.length > wireframeImageLimit) {
    return `Attach up to ${wireframeImageLimit} wireframe images.`;
  }
  if (images.some((image) => !wireframeImageTypes.includes(image.type))) {
    return "Choose PNG, JPEG, or WebP images.";
  }
  if (images.some((image) => !image.size || image.size > wireframeImageSize)) {
    return `Each image must be between 1 byte and ${wireframeImageSize / 1024} KB.`;
  }
  return "";
}

export const requestFieldLabels = {
  purpose: "Statement of purpose and goals",
  scope: "Scope and must-have features",
  budgetRange: "Budget range",
  timeline: "Desired timeline",
  referenceLinks: "Reference links",
  audience: "Target audience",
  personas: "Personas and scenarios",
  sitemap: "Site map",
  wireframes: "Wireframe notes",
};

export const requiredProjectFields = [
  "purpose",
  "scope",
  "budgetRange",
  "timeline",
  "audience",
];

export const requiredRequestFields = ["purpose", "audience"];

export const styleGuideFieldLabels = {
  branding: "Branding guidelines",
  typography: "Typography choices and justification",
  colors: "Color palette",
  elements: "Element styling",
};

export function requestAccountUrl(path) {
  return path + "?" + new URLSearchParams({ returnTo: requestDraftUrl });
}

export function accountDestination(returnTo, role) {
  return returnTo === requestDraftUrl && role === "client"
    ? requestDraftUrl
    : dashboardUrl;
}
