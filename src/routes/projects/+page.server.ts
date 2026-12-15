import type { RequestEvent } from "@sveltejs/kit";
import { AccessError, requireAccount } from "../../lib/server/access.ts";
import { redirect, fail, error } from "@sveltejs/kit";
import {
  loadRequestForm,
  submitFreelancerRequest,
} from "../../lib/server/freelancer-requests.ts";
import {
  projectWorkspace,
  mutateProject,
  InputError,
} from "../../lib/server/projects.ts";
export async function load({ locals, url }: RequestEvent) {
  const user = requireAccount(locals);
  try {
    const workspace = await projectWorkspace(locals.supabase!, user, url);
    if (
      user.role === "client" &&
      workspace.view === "projects" &&
      !workspace.project
    ) {
      return {
        ...workspace,
        requestForm: await loadRequestForm(locals.freelancerDirectory),
      };
    }
    return workspace;
  } catch (e) {
    if (e instanceof AccessError) error(e.status, e.message);
    error(503, "Projects could not be loaded. Please retry.");
  }
}
export const actions = {
  request: (event: RequestEvent) =>
    submitFreelancerRequest(event, { requireProjectName: true }),
  mutate: async ({ locals, request }: RequestEvent) => {
    const user = requireAccount(locals);
    const fields = await request.formData().catch(() => null);
    if (!fields)
      return fail(400, {
        error: "The form could not be read. Please try again.",
      });
    let outcome;
    try {
      outcome = await mutateProject(locals.supabase!, user, fields);
    } catch (e) {
      if (e instanceof AccessError) return fail(e.status, { error: e.message });
      return fail(503, {
        error: "Your change could not be saved. Check access and retry.",
      });
    }
    if (typeof outcome === "string") redirect(303, outcome);
    return outcome;
  },
};
