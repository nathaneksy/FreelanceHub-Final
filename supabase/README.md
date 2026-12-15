# Supabase development setup

The team has a shared development project. For normal onboarding, obtain its URL and publishable key privately from the team, configure `.env`, and run the read-only connection check below. Do not create a replacement database or rerun the initial migration on the shared project. The creation steps below apply only to a new empty project.

## 1. Create the project

Create a Supabase account/organization if needed, then create a development project in the dashboard. Choose a suitable region and plan, and store the database password privately. The application does not need that password or a service-role/secret key. It uses the publishable key plus each user's verified session and database row-level security.

## 2. Apply migrations in order

In the project's SQL Editor, run each committed file once, in order:

1. `migrations/202612090001_freelancehub.sql`
2. `migrations/202612090002_message_feed.sql`
3. `migrations/202612090003_project_insert_visibility.sql`
4. `migrations/202612110001_request_project_name.sql`
5. `migrations/202612110002_freelancer_proposals.sql`
6. `migrations/202612110003_lock_project_details.sql`

The last three migrations preserve proposal names, expose eligible proposal details with private image access, and lock project identity fields after creation. On an existing project, apply only migrations that have not already succeeded. Never rerun the initial schema migration or reset the shared database.

These files create the schema, constraints, indexes, RLS policies, invitation/request RPCs, profile trigger, and private `wireframes` bucket. They target a fresh project and deliberately do not drop existing tables or use a destructive reset. If a project already contains a schema/users, stop and review an incremental migration/backfill instead. Existing Auth users created before the profile trigger need a controlled profile backfill.

For a team using the Supabase CLI, link the development project and apply these versioned migrations through the team's normal migration workflow; do not mix unrecorded dashboard changes with migrations. Do not rerun a migration that has already succeeded. Each migration is transactional. If the first SQL Editor run fails, its transaction rolls back: inspect the error before retrying.

## 3. Configure Auth

Basic email/password Auth is included in Supabase's Free plan. Open **Authentication → Sign In / Providers**, enable new-user signup, open **Email**, and enable the Email provider. For a dedicated development project, **Confirm email** can be off; keep it on and configure email delivery for public deployment. The default sender restricts delivery to authorized organization-member addresses. See [email delivery](https://supabase.com/docs/guides/auth/auth-smtp).

Enable email/password authentication. Keep email confirmation enabled for the hosted project. Set Site URL to `http://127.0.0.1:5173` while developing and allow `http://127.0.0.1:5173/auth/callback` as a redirect. Add the exact deployed HTTPS callback when hosting is configured. Use the same hostname consistently: `localhost` and `127.0.0.1` do not share cookies. Test sign-up email delivery with two real test addresses you control; public email delivery limits can affect classroom testing.

Registration offers Client or Freelancer, defaulting to Client to preserve the team's request-draft journey. Each freelancer gets an isolated workspace and can be selected publicly by name. This is not an admin role. A database trigger records the initial role in `profiles`; authenticated users can edit their name/discoverability but cannot change the role. Editing Auth user metadata does not change application permissions.

## 4. Connect the application

Copy `.env.example` to ignored `.env`. Obtain the project URL and publishable key from the project's connection/API settings:

```dotenv
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
```

Do not paste database passwords, service-role keys, or secret API keys into chat, Git, or public variables. Neither is required here. These settings are runtime private variables declared in `src/env.ts`. The publishable key is not itself a password; authorization still depends on RLS and verified user sessions. Set the same variables in the production hosting environment when deploying.

Run `npm ci --include=dev`, `npm run backend:check`, `npm run dev`, and open `http://127.0.0.1:5173`. Restart after changing environment variables. With neither variable set, the public homepage and read-only `/demo` continue to work. Partial configuration fails rather than silently pretending the backend is connected. Both variables alone do not create tables: apply migrations first.

### Reproducible connectivity check

`npm run backend:check` loads the local `.env` and calls the existing public directory RPC. A successful check confirms connectivity and that RPC/schema availability without printing directory rows or credentials. It creates no accounts, sends no emails, and changes no data. It is not a full authentication, migration-version or RLS audit. Send the team the PASS line or HTTP status, never your environment file.

For the built server, environment files are not loaded automatically:

```sh
APP_ORIGIN=http://127.0.0.1:5180 npm run build
PORT=5180 HOST=127.0.0.1 BODY_SIZE_LIMIT=2M node --env-file=.env build/index.js
```

Open `/api/health` for the app's read-only connection check. A successful response reports `status: ok`, `mode: supabase`. For the existing preview browser tests, explicitly set both Supabase variables to empty when starting the server; those tests intentionally expect accounts to be unavailable.

If port 5173 is occupied by another project, use `npm run dev -- --port 5174 --strictPort`. Add the exact `http://127.0.0.1:5174/auth/callback` to the project's Auth redirect allowlist before testing email confirmation. Never change the team's Site URL without coordinating with its owner.

## 5. Hosted acceptance checklist

- Register a freelancer and client; confirm email and sign in. Verify logout and returning login. A callback opened in another tab will not carry the original tab's draft; return to that tab and log in if needed.
- For each test account, use **Forgot Password** on the sign-in page. Open the reset email in the same browser profile, set a new password, and verify that the new password works after signing out. Recovery uses the same allowlisted `/auth/callback` URL and Supabase email delivery as registration.
- As client, submit a request with up to two valid wireframe images. Refresh/retry the same submission without creating duplicate requests. Uploaded objects are private; authenticated access creates short-lived signed links.
- As the selected/eligible freelancer, accept a request. A second claim must fail. Acceptance creates a linked client and project atomically. Unpublished requests remain unavailable until their uploads finish.
- Client saves a style guide only after acceptance. Another client cannot view or edit it. The freelancer request listing returns brief summaries, not every pending client's entire submission.
- Open `/projects` from the team's `/workspace`. Freelancer creates/edits/archives clients and projects, updates progress, creates/edits/completes/deletes tasks, and posts/edits messages. Deletion requires confirmation.
- The linked client sees only assigned projects and visible tasks; direct API reads must not expose internal work. Try another freelancer/client account and forged IDs, not merely hidden UI buttons.
- For an unlinked client record, generate an invitation from Clients. Share the one-time code privately. A signed-in Client with the matching email pastes it in Profile settings. Expiry is seven days; regenerating invalidates previous outstanding codes.
- `/api/health` returns Supabase mode and a healthy database operation without disclosing rows. No environment variables or tokens appear in client payloads/logs.

## Tests and limits

`npm test` includes PGlite (local PostgreSQL) migration/RLS tests with minimal `auth`/`storage` catalog stubs, plus provider/route unit tests. This validates SQL and important permission boundaries without a hosted account. It does **not** validate Supabase Auth email/token refresh, PostgREST behavior, actual Storage upload/signing, or deployed proxy/cookie settings. Those require the hosted checklist after the project is connected.

Private file uploads are staged under the client/submission with deterministic content hashes. Failed uploads leave an unpublished request so the same submission can retry; successful metadata inserts are idempotent. Abandoned staged requests/files need a cleanup/retention task before production use. The app does not use a service-role key to bypass RLS. Keep schema, storage policies, and permission tests together in reviewed PRs.

Richer account/profile fields, advanced notifications, realtime updates, invoice/file approval features, and production abuse/rate-limit controls remain separate work. The bakeoff demo remains fictional and read-only; it is never converted into a real authenticated workspace.

References: [Supabase SvelteKit SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=sveltekit), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [API keys](https://supabase.com/docs/guides/getting-started/api-keys).
