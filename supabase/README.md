# Supabase setup

FreelanceHub uses Supabase for authentication, PostgreSQL, and private wireframe storage.

## Connect locally

Use the team's existing Supabase project. Copy `.env.example` to `.env` in the repository root and enter the project settings:

```dotenv
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
```

Use the base URL without `/rest/v1` or `/auth/v1`. Keep `.env` out of Git. The app does not need a database password or service-role key.

From the repository root, run:

```sh
npm ci --include=dev
npm run backend:check
npm run dev
```

Open **http://127.0.0.1:5173**. Restart the server after changing `.env`. The connection check is read-only; it does not test complete account or upload workflows.

## Database migrations

For a **new, empty project**, run these files in the Supabase SQL Editor in order:

1. `migrations/202612090001_freelancehub.sql`
2. `migrations/202612090002_message_feed.sql`
3. `migrations/202612090003_project_insert_visibility.sql`
4. `migrations/202612110001_request_project_name.sql`
5. `migrations/202612110002_freelancer_proposals.sql`
6. `migrations/202612110003_lock_project_details.sql`

For the shared project, apply only missing migrations. Do not rerun the initial schema migration or reset the database.

## Authentication settings

In **Authentication ? Sign In / Providers**, allow new-user signup and enable the **Email** provider.

- **Local Site URL:** `http://127.0.0.1:5173`
- **Allowed redirect URL:** `http://127.0.0.1:5173/auth/callback`
- **Confirm email:** may be off for development; enable it with working email delivery for public deployment.

Use the same hostname consistently. Add the exact deployed HTTPS callback when hosting the app. Test confirmation and password recovery with inboxes you control; see [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp) for sender configuration.

## Troubleshooting

- **Signup returns 404:** check that `SUPABASE_URL` has no API suffix.
- **Account or upload errors:** confirm the Auth settings and required migrations, then inspect the sanitized error code in the server terminal.
- **Connection status:** `/api/health` should return `status: ok` and `mode: supabase` when connected.

For hosting and final verification, see [Deployment](../docs/DEPLOYMENT.md) and the [QA report](../docs/QA_REPORT.md).
