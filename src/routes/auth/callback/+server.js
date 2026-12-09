import { redirect, error } from "@sveltejs/kit";
import {
  accountDestination,
  requestDraftUrl,
} from "../../../lib/request-flow.js";
import { verifiedAccount } from "../../../lib/server/supabase.js";
export async function GET({ url, locals, cookies }) {
  if (!locals.supabase) error(503, "Account service is not configured.");
  const code = url.searchParams.get("code");
  if (!code) redirect(303, "/login?confirmation=failed");
  const outcome = await locals.supabase.auth.exchangeCodeForSession(code);
  if (outcome.error) redirect(303, "/login?confirmation=failed");
  const user = await verifiedAccount(locals.supabase);
  if (!user) redirect(303, "/login?confirmation=failed");
  const next = cookies.get("fh_auth_return_to");
  cookies.delete("fh_auth_return_to", { path: "/" });
  redirect(
    303,
    accountDestination(next === requestDraftUrl ? next : null, user.role),
  );
}
