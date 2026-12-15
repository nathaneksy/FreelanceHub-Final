# Card 5: client briefs and freelancer proposal review

## Behavior

Clients open **New project request** from their dashboard. Project name, purpose/goals, scope and must-have features, budget range, desired timeline, and audience are required. Personas, sitemap, reference links, wireframe notes, and up to two wireframe images are optional. Budget and timeline accept descriptive text, including an estimate request or flexible dates.

The server validates the fields, allowed reference URL schemes, image size/type/signature, and registered freelancer selection. It saves under the verified client, never a posted client ID. Validation and storage errors return text values, the freelancer choice, and the same submission ID, including with JavaScript disabled. Browser file inputs cannot be repopulated by a server response: after a full-page error, select attachments again. Dashboard drafts use an account-specific browser-storage key.

After submission, a confirmation links into proposal history. Clients reopen their own briefs and see pending/accepted status. Pending requests are published only after uploads finish. Acceptance creates the project under the client's project name, independently of the purpose. Eligible freelancers see the allowed brief sections and private wireframes. Requests addressed to another freelancer and other clients' requests remain private.

## Hosted repair

The December 16 read-only probe used the local `SUPABASE_URL` project `ihzbwffzhximhkeprvki.supabase.co`. The directory RPC returned HTTP 200. `freelancer_proposals` returned HTTP 404 / `PGRST202`, confirming that the configured project's REST API does not expose the required function. This verifies the local target only; compare the deployed app's project URL before applying migrations there.

No hosted migrations or test account mutations were performed. This workspace has only the application publishable key, with no database password, management token, or connected Supabase management tool. A publishable key is insufficient for DDL. Do not replace the project's database or reset its existing schema.

1. Compare the hosted project's reference with `SUPABASE_URL` in the running app. Use the updated main-based branch; the dashboard branch is already merged into main.
2. Inspect the team's migration history. With CLI-managed migrations, use the already linked project's usual `supabase migration list` and `supabase db push --dry-run` workflow before applying the pending files. With the team's SQL Editor workflow, run only files known to be pending. Do not mix migration histories.
3. Apply `202612110001_request_project_name.sql` first if pending, then `202612110002_freelancer_proposals.sql`. Apply `202612110003_lock_project_details.sql` if pending, then the new `202612160001_project_brief_fields.sql`. Never rerun initial table creation.
4. Run `supabase/verify-proposals.sql` in the same project's SQL Editor. Every readiness flag should be true. The final migration requests a PostgREST schema reload; if the function exists but `PGRST202` persists, run `NOTIFY pgrst, 'reload schema';` and retry.
5. Restart the app against the same project and complete the four-account flow below. SQL readiness alone does not verify Auth, Storage, or browser sessions.

## Verification

`npm run validate` checks formatting, Svelte diagnostics, unit/provider tests, local PostgreSQL migration/RLS tests, and the production build. The migration test covers named acceptance, every new planning field, returning to a client identity, other-client isolation, other-freelancer isolation, and private wireframes. PGlite uses minimal Auth/Storage catalog stubs; it does not replace hosted testing.

After building, `npm run test:e2e` starts a production server with Supabase explicitly disabled and runs the public draft and anonymous access browser regressions. These browser tests also run in CI. It does not test signed-in hosted workflows.

For the hosted test, use four existing confirmed **test accounts** in the same development project: two clients and two freelancers. Freelancers should be discoverable with distinct display names. Start the app with the project environment, then privately set these variables in your shell or an ignored env file:

```text
E2E_BASE_URL
E2E_CLIENT_EMAIL
E2E_CLIENT_PASSWORD
E2E_OTHER_CLIENT_EMAIL
E2E_OTHER_CLIENT_PASSWORD
E2E_FREELANCER_EMAIL
E2E_FREELANCER_PASSWORD
E2E_OTHER_FREELANCER_EMAIL
E2E_OTHER_FREELANCER_PASSWORD
```

Run `npm run test:e2e:hosted`. Missing settings fail immediately rather than reporting a skipped test as a pass. This test creates one `QA brief <timestamp>` request, uploads one small PNG, and accepts it into a project. It deliberately keeps that test record for inspection; it does not delete shared data or register users/send emails. It checks the form without JavaScript, input correction, sign-out/sign-in persistence, isolated browser accounts, full pre-acceptance details and image loading, and the final project name.

The same sequence can be run manually: submit a named brief distinct from its purpose, include all optional sections and a wireframe, choose one test freelancer, sign out and back in, check both unrelated accounts see nothing, review as the selected freelancer, accept, and verify the name/status on the client dashboard.

### Local results — December 16

- `npm run validate`: passed; Svelte reported zero errors/warnings, all 59 unit/provider/PostgreSQL tests passed, production build succeeded.
- `npm run test:e2e`: 8 passed; 2 existing configured-registration tests skipped because this run intentionally disables Supabase. The separate four-account hosted test was not run.
- `supabase/verify-proposals.sql`: all readiness flags passed against the migrated local PostgreSQL fixture. Hosted readiness remains pending.
- Production browser tests build with `APP_ORIGIN` matching the test server, preserving normal CSRF checks. The first run exposed a test-server origin mismatch; the corrected run passed.

## Handoff / board result

Record the migration versions actually applied, the app commit/project reference, and actual test results on the card. Do not mark hosted acceptance complete based on local tests. The card comment can use:

> Card 5 implementation and local validation are ready. The configured hosted project returned PGRST202 for freelancer_proposals. Hosted migration application and four-account Auth/Storage acceptance still need the project's migration operator. Apply the pending migrations in docs/CARD5_PROJECT_BRIEFS.md and record the verification results here.

## Main integration repair

The starting main commit `dac7d9b` contained literal merge-conflict markers in `src/hooks.server.js` and `src/lib/Action.svelte`. They were resolved to the existing Supabase verified-session provider and demo write guard so the application can compile and the persistence/access tests exercise the agreed backend. Unconfigured health status again reports saving unavailable. The unused JSON-store implementation is left in place; it is not wired to authenticated application requests.
