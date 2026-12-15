import type { RequestEvent } from "@sveltejs/kit";
import { backendStatus } from "../../../lib/server/backend.ts";
export async function GET({ locals }: RequestEvent) {
  if (locals?.supabase) {
    const { error } = await locals.supabase.rpc("selectable_freelancers");
    return Response.json(
      {
        status: error ? "unavailable" : "ok",
        mode: "supabase",
        backend: {
          database: error ? "unavailable" : "configured",
          authentication: "configured",
          writesEnabled: !error,
        },
      },
      { status: error ? 503 : 200 },
    );
  }
  return Response.json({
    status: "ok",
    mode: "read-only-preview",
    backend: backendStatus,
  });
}
