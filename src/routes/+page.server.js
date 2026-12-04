// src/routes/+page.server.js
import { error, fail, redirect } from "@sveltejs/kit";
import { loadWorkspace, handleMutation } from "../lib/server/backend.js";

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
    if (result.status >= 400) {
      return fail(result.status, result.data);
    }
    return result.data;
  },
  logout: ({ cookies }) => {
    cookies.delete("fh_session", { path: "/" });
    redirect(303, "/login");
  },
};