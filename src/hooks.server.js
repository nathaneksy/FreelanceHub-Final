import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "$app/env/private";
import { bindBackend } from "./lib/server/session.js";

export async function handle({ event, resolve }) {
  await bindBackend(event, {
    PUBLIC_SUPABASE_URL: SUPABASE_URL,
    PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
  });
  const response = await resolve(event);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}
