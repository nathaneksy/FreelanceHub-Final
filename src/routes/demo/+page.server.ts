import type { RequestEvent } from "@sveltejs/kit";
import { error, fail, redirect } from "@sveltejs/kit";
import { previewWorkspace } from "../../lib/server/preview.ts";
import { unavailableAction } from "../../lib/server/backend.ts";

export function load({ url }: RequestEvent) {
  const data = previewWorkspace(url.searchParams);
  if (url.searchParams.has("project") && !data.project)
    error(404, "Project unavailable");
  return data;
}
function backendUnavailable() {
  const result = unavailableAction();
  return fail(result.status, result.data);
}
export const actions = {
  mutate: backendUnavailable,
  logout: () => redirect(303, "/login"),
};
