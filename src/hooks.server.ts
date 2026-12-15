import type { Handle } from "@sveltejs/kit/hooks";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "$app/env/private";
import { bindBackend } from "./lib/server/session.ts";
import { error } from "@sveltejs/kit";

export const handle: Handle = async ({ event, resolve }) => {
  try {
    await bindBackend(event, {
      PUBLIC_SUPABASE_URL: SUPABASE_URL,
      PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
    });
  } catch {
    error(
      503,
      "The account service is temporarily unavailable. Please try again.",
    );
  }
  const response = await resolve(event);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
};
