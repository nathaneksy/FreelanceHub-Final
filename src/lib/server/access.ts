import type { User, Role } from "../models.ts";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";
import { error, redirect } from "@sveltejs/kit";

export class AccessError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

export function supportedRole(role: unknown): role is Role {
  return role === "client" || role === "freelancer";
}

/** Only pass identities resolved by the server hook, never submitted form data. */
export function requireAccount(locals: Pick<App.Locals, "user">) {
  if (!locals.user) redirect(303, "/login");
  if (!supportedRole(locals.user.role))
    error(403, "Workspace access is unavailable for this account.");
  return locals.user;
}

export function requireActor(
  user: User | null | undefined,
  accountId: string,
  role: Role,
) {
  if (!user) throw new AccessError("Sign in to continue.", 401);
  if (user.role !== role || !user.id || user.id !== accountId)
    throw new AccessError("This operation is unavailable for this account.");
  return user;
}

/** The request-scoped client also enforces database RLS for linked clients. */
export async function requireProjectAccess(
  client: SupabaseClient<Database>,
  user: User | null | undefined,
  projectId: string,
  ownerOnly = false,
) {
  if (!user) throw new AccessError("Sign in to continue.", 401);
  if (!supportedRole(user.role) || (ownerOnly && user.role !== "freelancer"))
    throw new AccessError("This operation is unavailable for this account.");
  let query = client.from("projects").select("id").eq("id", projectId);
  if (ownerOnly) query = query.eq("owner_id", user.id);
  const { data, error: failure } = await query.maybeSingle();
  if (failure) throw new Error("Project access could not be checked.");
  if (!data || data.id !== projectId)
    throw new AccessError("Project unavailable.", 404);
  return data;
}
