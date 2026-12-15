import type { RequestEvent } from "@sveltejs/kit";
import { redirect, error } from "@sveltejs/kit";
export async function POST({ locals, url }: RequestEvent) {
  const switching = url.searchParams.get("intent") === "switch-account";
  if (locals.supabase) {
    const { error: failure } = await locals.supabase.auth.signOut(
      switching ? { scope: "local" } : undefined,
    );
    if (failure) error(503, "Could not sign out. Please retry.");
  }
  redirect(303, switching ? "/login" : "/");
}
