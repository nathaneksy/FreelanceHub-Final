import { redirect, fail, error } from "@sveltejs/kit";
import {
  loadRequestForm,
  submitFreelancerRequest,
} from "../../lib/server/freelancer-requests.js";
import {
  projectWorkspace,
  mutateProject,
  InputError,
} from "../../lib/server/projects.js";
export async function load({ locals, url }) {
  if (!locals.user) redirect(303, "/login");
  try {
    const workspace = await projectWorkspace(locals.supabase, locals.user, url);
    if (
      locals.user.role === "client" &&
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
    if (e instanceof InputError) error(e.status, e.message);
    error(503, "Projects could not be loaded. Please retry.");
  }
}
export const actions = {
  request: (event) =>
    submitFreelancerRequest(event, { requireProjectName: true }),
  mutate: async ({ locals, request }) => {
    if (!locals.user) redirect(303, "/login");
    let outcome;
    try {
      outcome = await mutateProject(
        locals.supabase,
        locals.user,
        await request.formData(),
      );
    } catch (e) {
      if (e instanceof InputError) return fail(e.status, { error: e.message });
      return fail(503, {
        error: "Your change could not be saved. Check access and retry.",
      });
    }
    if (typeof outcome === "string") redirect(303, outcome);
    return outcome;
  },
};
