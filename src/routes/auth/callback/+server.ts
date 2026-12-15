import type { RequestEvent } from "@sveltejs/kit";
import { redirect, error } from "@sveltejs/kit";
import {
  accountDestination,
  requestDraftUrl,
} from "../../../lib/request-flow.ts";
import { verifiedAccount } from "../../../lib/server/supabase.ts";
import {
  recoveryCookie,
  resetPasswordPath,
  verifiedRecoverySession,
} from "../../../lib/server/password-recovery.ts";
export async function GET({ url, locals, cookies }: RequestEvent) {
  if (!locals.supabase) error(503, "Account service is not configured.");
  const code = url.searchParams.get("code");
  if (!code) redirect(303, "/login?confirmation=failed");
  const auth = locals.supabase.auth;
  const flowId = url.searchParams.get("sb_flow_id");
  const outcome = await auth.exchangeCodeForSession(
    code,
    flowId ? { flowId } : undefined,
  );
  if (outcome.error) redirect(303, "/login?confirmation=failed");
  const user = await verifiedAccount(locals.supabase);
  if (!user) redirect(303, "/login?confirmation=failed");
  if (
    outcome.data &&
    "redirectType" in outcome.data &&
    outcome.data.redirectType === "recovery"
  ) {
    const session = await verifiedRecoverySession(
      auth,
      user,
      outcome.data.session?.access_token,
    );
    if (!session) redirect(303, resetPasswordPath);
    cookies.set(recoveryCookie, session, {
      path: resetPasswordPath,
      maxAge: 900,
      httpOnly: true,
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
    redirect(303, resetPasswordPath);
  }
  const next = cookies.get("fh_auth_return_to");
  cookies.delete("fh_auth_return_to", { path: "/" });
  redirect(
    303,
    accountDestination(next === requestDraftUrl ? next : null, user.role),
  );
}
