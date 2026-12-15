import type { RequestEvent } from "@sveltejs/kit";
import type { BackendSettings } from "./supabase.ts";
import {
  configured,
  makeClient,
  verifiedAccount,
  accountProvider,
  requestProvider,
} from "./supabase.ts";

/** Build all providers from the same cookie-backed, server-verified identity. */
export async function bindBackend(
  event: Pick<RequestEvent, "locals" | "cookies" | "url">,
  settings: BackendSettings,
  createClient = makeClient,
) {
  event.locals.user = null;
  delete event.locals.supabase;
  delete event.locals.accountAuth;
  delete event.locals.freelancerDirectory;
  delete event.locals.freelancerRequests;
  if (
    Boolean(settings.PUBLIC_SUPABASE_URL) !==
    Boolean(settings.PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  )
    throw new Error("Both Supabase environment variables must be configured.");
  if (!configured(settings)) return;
  const client = createClient(event, settings);
  event.locals.user = await verifiedAccount(client);
  event.locals.supabase = client;
  event.locals.accountAuth = accountProvider(
    client,
    event.url.origin,
    event.cookies,
  );
  const providers = requestProvider(client, event.locals.user);
  event.locals.freelancerDirectory = providers.directory;
  event.locals.freelancerRequests = providers.requests;
}
