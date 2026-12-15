# FreelanceHub

FreelanceHub gives freelancers and clients a shared home for projects, deadlines, tasks and conversations. The final application uses **Svelte 5, SvelteKit 3, strict TypeScript and Supabase PostgreSQL/Auth/Storage**, served by Node SSR.

Repository: [FreelanceHub-Final](https://github.com/nathaneksy/FreelanceHub-Final). Original pitch: [PROJECT_SPECIFICATION.docx](docs/PROJECT_SPECIFICATION.docx). Contributors and team agreements: [TEAM.md](docs/TEAM.md).

## Features

- Separate client/freelancer signup, login/logout, password recovery and profile editing.
- Freelancer client records, email-bound invitations and isolated workspaces.
- Project creation, deadline/status/progress updates and archiving/history.
- Tasks/milestones with editing, completion, confirmed deletion and internal/client-visible flags.
- Participant messages with author/owner editing and deletion.
- Client proposals, private wireframes, freelancer acceptance and accepted-request style guides.
- Responsive role-specific dashboards and a fictional, read-only `/demo`.
- **RBAC** enforced in server guards and PostgreSQL row-level security.

The team's current design fixes project name, description and client after creation. Status, deadline and progress remain editable. See [QA assessment](docs/QA_REPORT.md) for this scope decision and release limits.

## Setup

Install Node.js 24 (exact version in `.node-version`), then:

```sh
npm ci --include=dev
```

Copy `.env.example` to `.env` and obtain the shared development project settings privately from the team:

```dotenv
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
```

Use the base URL without `/rest/v1` or `/auth/v1`. Never commit `.env` or use a service-role key. Do not reset the shared database or rerun its initial migrations. A new project needs **all six migrations** in filename order; follow [Supabase setup](supabase/README.md).

```sh
npm run backend:check
npm run dev
```

Open **http://127.0.0.1:5173**. Stop older dev servers and restart after pulling changes or editing `.env`. Keep `APP_ORIGIN` unset for development. Configure Auth callbacks using the Supabase guide. Basic email/password Auth supports the Free plan.

With both Supabase values empty, the homepage and read-only demo work; accounts and saving explicitly remain unavailable. Demo identities never create authenticated sessions.

## Verification

```sh
npm run validate
npx playwright install chromium
npm run test:e2e
npm run test:integration
npm run audit:performance
```

`validate` checks source integrity (merge markers and explicit `any`), formatting, strict TypeScript/Svelte diagnostics, unit/PostgreSQL permission tests and the production build. Browser commands start/stop their own servers; run sequentially. The integration suite uses isolated PostgreSQL and a test-only Supabase HTTP fixture, never the shared database. It tests actual forms and real RLS with fixture authentication; hosted email/token refresh/Storage require separate acceptance checks.

Lighthouse saves JSON/HTML under ignored `.qa/lighthouse/`. Automated WCAG 2.1 AA rules are tested, but manual keyboard/screen-reader and deployed review remain necessary.

## CI and deployment

GitHub Actions runs validation, public/accessibility browsers and authenticated workflow tests for PRs and main pushes. Chromium is installed in CI; failure artifacts are retained. Hosted secrets are not required.

[render.yaml](render.yaml) configures a Node service with deployment **after CI checks pass**. Connecting the repository, providing environment settings, applying migrations and setting Auth callbacks are required once. See [deployment instructions](docs/DEPLOYMENT.md). Configuration alone is not evidence of a live deployment.

## Documentation

| Document                                          | Purpose                                                 |
| ------------------------------------------------- | ------------------------------------------------------- |
| [Architecture](docs/ARCHITECTURE.md)              | Request/data diagrams and component/security boundaries |
| [ADR 001](docs/adr/001-sveltekit-supabase.md)     | Stack, persistence and Auth decision                    |
| [ADR 002](docs/adr/002-testing-and-deployment.md) | Testing isolation and deployment decision               |
| [API](docs/API.md)                                | Actions, fields, roles, responses and RPCs              |
| [Deployment](docs/DEPLOYMENT.md)                  | Render, migrations, environments and release checks     |
| [QA report](docs/QA_REPORT.md)                    | Findings, requirement coverage, evidence and limits     |
| [Presentation](docs/PRESENTATION.md)              | Suggested demo and discussion sequence                  |
| [Supabase](supabase/README.md)                    | Backend setup and hosted acceptance checklist           |
| [Contributing](CONTRIBUTING.md)                   | Branch and team review workflow                         |

## Limits and future work

Verify real hosted email recovery, session refresh and signed uploads with controlled accounts before submitting a live demo. Abandoned uploads need a retention task for long-term production use. Deliverable approvals, payments, realtime notifications, PWA/offline, localization and advanced analytics are outside the core scope. The implemented optional advanced feature is RBAC.

The obsolete JSON-file account store is no longer used or tracked; Supabase owns credentials and persistence. The team still needs to choose a license.
