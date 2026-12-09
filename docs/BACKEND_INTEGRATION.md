# Backend integration handoff

**December 9, 2026 update:** Supabase integration and migrations now exist. Use [the current setup guide](../supabase/README.md). This earlier handoff describes the pre-integration baseline; it is retained as historical planning context. Live hosted validation is pending creation/connection of the development project.

## Removed from the prototype

The prior database module, embedded queries/schema initialization, password hashing, sessions, invitation consumption, mutations, database-dependent tests, seed data, and storage/hosting settings were not carried into this repository. No database package, runtime local-file database access, or migration runs here. This starter deliberately does not pick a replacement provider.

`preview.js` provides cloned fictional data for interface development, not an in-memory application database. Writes fail with 503; sample identities never enter `locals.user`. Login does not accept credentials. The role query parameter only controls the sample UI and offers no security guarantees.

## Decide together before implementation

- Provider and schema: logical users, workspaces/owners, clients, projects, tasks/milestones, messages, invitations, and session/auth identity association.
- Consistent ID types, field naming, timestamps, nullability, archive semantics, migrations, and transaction support. Current UI fixtures use the prototype's numeric IDs and snake_case fields; map provider results to a documented shared view model instead of leaking raw provider rows.
- Authentication: hosted identity vs custom credentials, signup/login/logout, session cookies, password reset/email verification, and the secure single-use client association flow.
- Environment separation, credential names, local/test setup, deterministic test fixtures, and how migrations are applied. Add variable names to `.env.example`; store actual secrets locally and in the host/GitHub settings.

`contracts.ts` contains initial async interface shapes only. Replace `unknown` results with agreed domain types and explicit mutation methods in the design PR. These interfaces are not a claim that a backend is implemented.

## Integration order

1. Implement/test the selected provider in server-only modules. Keep provider connections out of Svelte components.
2. Resolve verified identity in `hooks.server.js`. Set `event.locals.user` only after verification. Expired/revoked sessions must be rejected.
3. Load authorized project records in `src/routes/workspace/+page.server.js` after the existing sign-in and role checks. Keep internal work out of client responses. The public `/demo` route uses fictional sample data.
4. Implement signup/login/logout with validated inputs and explicit provider failures. Redirect successful sign-ins to `/workspace`. Consume invitations atomically, match the intended contact, and prevent duplicate association.
5. Implement validated mutations. Check role, workspace ownership, project association, and message authorship/participant rules on every request. Do not trust posted user/owner/role IDs. Protect form origins and keep private responses uncached.
6. Replace the current 503 actions, set the real capability flags, and enable the shared form fieldset only when actual operations are ready. Remove public role switching and the sample preview from the real-account workflow.
7. Replace preview tests with backend integration tests and add both role journeys to browser QA. Upgrade health checks to readiness only when a provider is connected.

## Acceptance tests required before real data

- Anonymous requests cannot read private resources or mutate them.
- Freelancers cannot read or change another workspace by changing an ID.
- Clients read only linked projects and never receive internal tasks.
- Clients cannot mutate clients, projects, tasks, or progress using forged POSTs.
- Participants post within authorized projects; authors or workspace owners edit/delete messages.
- Invitation replay, mismatched email, and duplicate account association are rejected.
- Signup/login/logout/expiry work, with secrets and hashes absent from client payloads and logs.
- Validation failures preserve useful context and do not report false success.
- Archive/history and confirmed task deletion match the specification.

## Freelancer request flow with Supabase

- In the SvelteKit server hook, use the request-scoped Supabase Auth client to verify the session and resolve the account role from server-controlled data before setting `locals.user`. Bind `locals.accountAuth` to the `ClientAccountFlow` contract. Set the session cookies before returning a signed-in result and provision public registrations as clients. [Supabase SvelteKit guide](https://supabase.com/docs/guides/getting-started/tutorials/with-sveltekit)
- Preserve the allowed destination `/#freelancer-request` during account confirmation. The callback can use `accountDestination` from `src/lib/request-flow.js` after verifying the account. Drafts are scoped to the original tab. If the confirmation opens a different tab, the client can log in from the original tab to resume.
- Bind `locals.freelancerRequests` to the `FreelancerRequestRepository` contract using the signed-in user's Supabase session. Store the verified client ID, submission ID, brief, and creation time. Enable Row Level Security for own-account reads and inserts, restrict inserts to clients using the team's trusted role source, and make `(client_id, submission_id)` unique so retries keep the original request. Return only that account's requests, newest first. [Supabase Row Level Security guide](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Bind `locals.freelancerDirectory` to the `FreelancerDirectory` contract. Expose only the IDs and public display names of registered freelancers who can be selected. Save any preferred freelancer with the request. The selection expresses a preference and does not accept or assign the project.
- Store wireframes in private request storage. Return short-lived download URLs only in the owner's Workspace. Use the client and submission IDs to make attachment writes retry-safe. `npm start` defaults to a 2 MB request body limit so it can accept two 750 KB images. Set `BODY_SIZE_LIMIT=2M` when running the built server directly. Collect the style guide after the freelancer accepts the project.
- Create requests as pending. `listForFreelancer` returns pending requests with no preferred freelancer or with the caller as the preferred freelancer, plus requests the caller has already accepted. Return only the request ID, status, purpose, and audience in this view.
- In `acceptForFreelancer`, change the status and set the accepting freelancer in one conditional database write. Require a verified freelancer and match the request ID, pending status, and preferred freelancer rule. Return false when no row matches so concurrent accept attempts cannot both succeed.
- In `saveStyleGuideForClient`, update only the request matching the verified client ID and accepted status. Return false when no row matches. Keep style guide values out of pending request responses and enforce these role, ownership, and status checks in the Supabase policies or functions as well as the application.

The original project specification remains the product contract. The copied interface still omits some proposed fields (for example project start dates, richer profile/contact information, and task priority/description). Track those as issues rather than assuming the prototype completed the final project's scope.
