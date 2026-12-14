# FreelanceHub

Shared project workspace for freelancers and their clients. This is the team's final-project starter, based on the Svelte/SvelteKit prototype. It is an independent repository, not a bakeoff branch or linked worktree.

## Current state

Supabase PostgreSQL, Auth, private Storage, and versioned migrations are implemented. The shared development project is available; each teammate must configure their ignored local `.env`. Follow [the Supabase setup guide](supabase/README.md). With no environment configuration, the public homepage and read-only `/demo` still work, while account and write requests remain unavailable rather than silently succeeding.

The `/demo` role switch remains a preview tool, **not authentication or access control**. Real accounts use Supabase-verified identity, a database-owned role, and row-level security. `/workspace` preserves the team's request/style-guide workflow; `/projects` restores client, project, task, milestone, and message management. Public registration supports separate Client and Freelancer accounts. Read-only connectivity has been checked. Hosted Auth/email/Storage and multi-user acceptance tests still need controlled test accounts; see [validation evidence](supabase/VALIDATION.md).

The current route, role, request and assignment contract is in [Backend workflow (Card 2)](docs/BACKEND_WORKFLOW.md).

## Start developing

Install Node.js 24 and npm, then clone this new repository and run:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173 and choose **View demo** to explore the sample workspace at `/demo`. Use the banner to switch between freelancer and client views. No database account, seed command, or credentials are needed. The original project requirements are in `docs/PROJECT_SPECIFICATION.docx`.

To connect Supabase, copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` after applying the migrations. Do not commit real environment files. `APP_ORIGIN` is an optional **build-time** canonical origin for SvelteKit 3; leave it unset locally. `PORT`/`HOST` configure the Node adapter at runtime. Keep CSRF origin protection enabled.

## Checks

```sh
npm run format
npm run validate
npm run backend:check
```

`validate` checks formatting, Svelte diagnostics, unit tests, and the production build. The lockfile is committed so CI and teammates install the same versions. Use `npm ci` after pulling dependency changes; use `npm install <package>` only when intentionally changing dependencies and commit both manifest and lockfile.

Production: `npm run build`, then `npm start`. For browser QA, build with `APP_ORIGIN=http://127.0.0.1:5180`, start with `PORT=5180` and `HOST=127.0.0.1`, install Chromium once (`npx playwright install chromium`), and run `npm run test:e2e` in another terminal. `E2E_BASE_URL` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE` can select another server/browser. Stop the production server before rebuilding. See [development commands](CONTRIBUTING.md).

## Where to work

| Area                             | Files                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------- |
| Public homepage                  | `src/routes/+page.svelte`                                                        |
| Demo workspace and shared layout | `src/routes/demo/+page.svelte`, `src/routes/+layout.svelte`, `src/app.css`       |
| Dashboard/projects list          | `src/lib/views/DashboardView.svelte`                                             |
| Client management view           | `src/lib/views/ClientsView.svelte`                                               |
| Tasks/messages/project details   | `src/lib/views/ProjectDetails.svelte`                                            |
| Profile view                     | `src/lib/views/ProfileView.svelte`                                               |
| Shared form components           | `src/lib/Action.svelte`, `Field.svelte`, `ProjectForm.svelte`, `WorkForm.svelte` |
| Server loads/actions             | `src/routes/demo/+page.server.js`, `src/routes/login/+page.server.js`            |
| Backend handoff                  | `src/lib/server/backend.js`, `contracts.ts`, `docs/BACKEND_INTEGRATION.md`       |
| Temporary sample data            | `src/lib/server/preview.js`                                                      |

Demo forms remain disabled. Authenticated `/projects` forms use real server actions and database policies. `/api/health` reports unconfigured preview mode without keys; when configured it checks a Supabase RPC and returns 503 if the database operation fails. The backend adapters are `src/lib/server/supabase.js` and `projects.js`, with schema/policies in `supabase/migrations`.

## Team workflow

Start an issue, make a short-lived feature branch, open a pull request into `main`, pass CI, and get a teammate review before merging. Do not share passwords or make routine direct pushes to `main`. Each teammate uses their own clone and GitHub account. See [CONTRIBUTING.md](CONTRIBUTING.md) and [GitHub setup](docs/GITHUB_SETUP.md) for exact commands, collaborator invitations, and branch rules.

GitHub's required-review/check settings are configured in the remote repository, not automatically by these files. The included CI workflow and templates become available after the first push. Browser tests are available locally; CI currently runs format, diagnostics, unit tests, and build.

## Next work

1. Connect to the shared Supabase development project with the team-provided settings; do not rerun its initial migrations.
2. Configure Auth callback URLs and the two environment values using the setup guide.
3. Run the hosted multi-user acceptance checklist, including RLS, uploads, confirmation and logout.
4. Review the documented route/role/workflow contract and reconcile developer onboarding requirements with the team.
5. Review each requirement in the specification and plan remaining field/feature work.

No automated deployment is configured for this starter. Agree on hosting, provider credentials, and environment separation first. Team members and responsibilities can be recorded in [docs/TEAM.md](docs/TEAM.md). Choose a project license with the team before adding one.

The changes and local verification evidence are summarized in [the starter review](docs/REVIEW.md).
