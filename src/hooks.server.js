<<<<<<< HEAD
import { 
  createAccountAuth,
  freelancerDirectory, 
  freelancerRequests,
  getUserById,
} from "./lib/server/backend.js";

export async function handle({ event, resolve }) {
  // Populate this only after a real authentication provider verifies a request.
  // Preview identities must never be assigned to locals.user.
  const sessionId = event.cookies.get("fh_session");
  event.locals.user = getUserById(sessionId);
  event.locals.accountAuth = createAccountAuth(event.cookies);
  event.locals.freelancerDirectory = freelancerDirectory;
  event.locals.freelancerRequests = freelancerRequests;

=======
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "$app/env/private";
import { bindBackend } from "./lib/server/session.js";

export async function handle({ event, resolve }) {
  await bindBackend(event, {
    PUBLIC_SUPABASE_URL: SUPABASE_URL,
    PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
  });
>>>>>>> 97a7c3e48648902dc440468d367201fb4fa5bf38
  const response = await resolve(event);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}
