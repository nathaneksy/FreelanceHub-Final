import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "$app/env/private";
import {
  configured,
  makeClient,
  verifiedAccount,
  accountProvider,
  requestProvider,
} from "./lib/server/supabase.js";
export async function handle({ event, resolve }) {
  event.locals.user = null;
  const settings = {
    PUBLIC_SUPABASE_URL: SUPABASE_URL,
    PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
  };
  if (Boolean(SUPABASE_URL) !== Boolean(SUPABASE_PUBLISHABLE_KEY))
    throw new Error("Both Supabase environment variables must be configured.");
  if (configured(settings)) {
    const client = makeClient(event, settings);
    event.locals.supabase = client;
    event.locals.user = await verifiedAccount(client);
    event.locals.accountAuth = accountProvider(
      client,
      event.url.origin,
      event.cookies,
    );
    const providers = requestProvider(client);
    event.locals.freelancerDirectory = providers.directory;
    event.locals.freelancerRequests = providers.requests;
  }
  const response = await resolve(event);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}
