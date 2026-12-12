import { AccessError, requireAccount } from "../../lib/server/access.js";
import { redirect, fail, error } from "@sveltejs/kit";
import { projectWorkspace, mutateProject } from "../../lib/server/projects.js";
export async function load({ locals, url }) {
  requireAccount(locals);
  try {
    return await projectWorkspace(locals.supabase, locals.user, url);
  } catch (e) {
    if (e instanceof AccessError) error(e.status, e.message);
    error(503, "Projects could not be loaded. Please retry.");
  }
}
export const actions = {
  mutate: async ({ locals, request }) => {
    requireAccount(locals);
    let outcome;
    try {
      outcome = await mutateProject(
        locals.supabase,
        locals.user,
        await request.formData(),
      );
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
