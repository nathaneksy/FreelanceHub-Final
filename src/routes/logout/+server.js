import { redirect, error } from "@sveltejs/kit";
export async function POST({ locals }) {
  if (locals.supabase) {
    const { error: failure } = await locals.supabase.auth.signOut();
    if (failure) error(503, "Could not sign out. Please retry.");
  }
  redirect(303, "/login");
}
