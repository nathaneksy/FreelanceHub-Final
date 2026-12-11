const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;

try {
  if (!url || !key)
    throw new Error("Set both Supabase variables in your local .env.");
  const base = new URL(url);
  if (
    base.protocol !== "https:" ||
    base.pathname !== "/" ||
    base.search ||
    base.hash
  )
    throw new Error("Use the HTTPS project base URL, without an API path.");
  const response = await fetch(
    new URL("/rest/v1/rpc/selectable_freelancers", base),
    {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok)
    throw new Error(
      `Backend check failed (HTTP ${response.status}). Check the project URL, publishable key, migrations, and RPC grants.`,
    );
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Unexpected backend response.");
  console.log(
    "PASS: development backend reachable; public directory RPC and schema are available.",
  );
  console.log(
    "Read-only check only: no accounts, messages, files, or database rows were created.",
  );
  console.log(
    "Auth email, session refresh, private RLS and Storage journeys require the hosted acceptance checklist.",
  );
} catch (failure) {
  console.error(
    failure instanceof Error &&
      failure.message.startsWith("Backend check failed")
      ? failure.message
      : "Backend check could not complete. Check both .env values, project availability, and network access.",
  );
  process.exitCode = 1;
}
