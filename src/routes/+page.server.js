import { error, fail, redirect } from "@sveltejs/kit";
import { handleMutation, loadWorkspace } from "../lib/server/backend.js";

export function load({ url, locals }) {
  const data = loadWorkspace(url.searchParams, locals.user);
  if (url.searchParams.has("project") && !data.project) {
    error(404, "Project unavailable");
  }
  return data;
}

export const actions = {
  mutate: async ({ request, locals }) => {
    const formData = await request.formData();
    const result = handleMutation(formData, locals.user);
    if (result.status !== 200) {
      return fail(result.status, result.data);
    }
    return { success: true };
  },

  logout: async ({ locals }) => {
    await locals.accountAuth?.signOut();
    redirect(303, "/login");
  },
};