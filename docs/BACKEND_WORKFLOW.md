# Shared backend workflow (Card 2)

Status: implemented baseline from merged main, documented for team review on December 11, 2026. Supabase is the team's selected provider. This document records the current code contract so Cards 3–6 can build against it; it does not claim that every teammate has approved all product decisions.

## Checklist and evidence

| Card 2 item                           | Implementation / evidence                                                                       | Remaining team action                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Database and authentication provider  | Supabase PostgreSQL, Auth, private Storage; request-scoped publishable-key client               | Use the shared development project and privately supplied settings                                         |
| Routes, roles, developer accounts     | Route matrix below; common account guards; database profiles and RLS                            | Review public Freelancer signup versus Card 3's earlier invitation/approval wording                        |
| Request fields, assignments, statuses | Field and transition contracts below; atomic acceptance RPC                                     | Confirm that pending/accepted is the intended MVP; rejection/cancellation/reassignment are not implemented |
| Storage and migrations                | Ordered incremental SQL migrations in `supabase/migrations`; PGlite policy tests                | Track which migrations are applied on the hosted project; never rerun initial creation there               |
| Auth and server sessions              | `hooks.server.js` → `session.js`; verified Auth identity plus profile; PKCE callback and logout | Run hosted email, token refresh and multi-user acceptance with controlled test accounts                    |
| Shared access checks                  | `access.js`, request-bound providers, project guards, database RLS and protected RPCs           | Review policy tests with the role/route contract                                                           |
| Setup and teammate connectivity       | `supabase/README.md`, `npm run backend:check`, validation record                                | Each teammate runs the read-only check and reports success or sanitized failures                           |

## Provider and identity

Use Supabase email/password Auth, PostgreSQL storage, and the private `wireframes` Storage bucket. The application uses `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; it never requires a service-role key. A verified request resolves `auth.getUser()` and loads its profile from the database. Account role comes from `profiles`, not editable session metadata or URL parameters. Unsupported roles fail closed. Server cookies use HttpOnly, SameSite=Lax, root path, and Secure on HTTPS. Keep SvelteKit form-origin checks enabled.

Registration currently offers Client or Freelancer. The server selects an explicit registration method and the database trigger stores the initial role. Clients cannot update their profile role. A Freelancer owns an isolated workspace and is not a system administrator. The existing client invitation links an email-matched client to a freelancer's client record; it is not a developer invitation. Do not present that invitation as fulfilling Card 3's developer-approval requirement.

## Public and private routes

| Route                           | Signed-out visitor                                      | Client                                                            | Freelancer                                                    |
| ------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| `/` GET                         | Public homepage, draft form, public freelancer names    | Same; may submit own request                                      | Same; cannot submit a client request                          |
| `/` request action              | 401 / account prompt                                    | Creates own staged request                                        | 403                                                           |
| `/demo`                         | Fictional read-only preview                             | Same                                                              | Same                                                          |
| `/register`, `/login`           | Account forms when configured                           | Redirect signed-in user to safe destination                       | Redirect signed-in user to workspace                          |
| `/auth/callback`                | Exchanges valid confirmation code and verifies identity | Only safe stored return destination                               | Workspace                                                     |
| `/logout` POST                  | Redirect to login                                       | Signs out provider session                                        | Signs out provider session                                    |
| `/workspace`                    | Redirect to login                                       | Own requests and accepted style guides                            | Eligible pending briefs and accepted requests                 |
| `/workspace` accept action      | Redirect to login                                       | 403                                                               | Atomic claim of eligible pending request                      |
| `/workspace` style-guide action | Redirect to login                                       | Update own accepted request                                       | 403                                                           |
| `/projects`                     | Redirect to login                                       | Linked projects, visible tasks, participant messages, own profile | Own clients/projects/tasks, participant messages, own profile |
| `/api/health`                   | Read-only readiness response; no rows returned          | Same                                                              | Same                                                          |

Direct database access is subject to RLS and grants, even if a caller bypasses these routes. No client-supplied owner ID, role, project ID or hidden button is sufficient authorization. Project guards query with the request-scoped client; owner mutations additionally constrain `owner_id`. Request provider methods reject an account ID that does not match the verified actor, while database RPCs enforce request ownership and assignment eligibility.

## Request data contract

IDs are UUID strings. `submissionId` is a browser-generated UUID v4 used with the verified client ID as an idempotency key. Repeating the same submission keeps the first request; it does not edit a submitted brief.

| Field                               | Rule                                                                                                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `purpose`, `audience`               | Required trimmed strings, maximum 3,000 characters each                                                                                       |
| `personas`, `sitemap`, `wireframes` | Optional strings, maximum 3,000 characters each                                                                                               |
| `preferredFreelancerId`             | Optional registered, discoverable freelancer UUID; expresses preference, not an assignment                                                    |
| `wireframeImages`                   | Up to two PNG/JPEG/WebP files, each 1–768,000 bytes; server checks MIME and file signature                                                    |
| Style guide                         | `branding`, `typography`, `colors`, `elements`: optional strings up to 3,000 characters each; editable by owning client only after acceptance |

Keep private images under the client's submission path. Uploads precede publication (`ready=true`); failed uploads leave an unpublished request for retry. Downloads use short-lived signed URLs. Uploaded image content, private briefs and style guides are not part of the public freelancer directory. Eligible authenticated freelancers receive the allowlisted brief and signed wireframe previews through the proposal RPC; style guides stay outside that RPC.

The dashboard additionally requires `projectName` (1–200 characters), `scope`, `budgetRange`, and `timeline` (1–3,000 each). The existing public request form retains its required purpose/audience fields for compatibility. `referenceLinks` is optional: up to 10 HTTP(S) URLs without embedded credentials, separated by whitespace, up to 3,000 characters total. Combined serialized briefs are capped at 18,000 characters to stay within the database's JSONB limit. Budget and timeline are descriptive text, allowing an explicit request for an estimate or a flexible deadline. Existing stored briefs remain readable without the new fields.

## Assignment and state transitions

1. A verified client submits a brief. The server creates a `pending`, unpublished request and stages attachments. The request becomes available after publication.
2. If a preferred freelancer is selected, only that freelancer may accept. Otherwise any authenticated Freelancer may accept. The proposal RPC exposes the allowed brief fields, client name, and signed wireframe previews to eligible freelancers before acceptance. Other clients and ineligible freelancers remain excluded.
3. The acceptance RPC atomically changes `pending` to `accepted`, records the accepting freelancer, links/creates the client record in that workspace, and creates the corresponding project. A duplicate/losing claim returns false, surfaced as HTTP 409. Clients cannot assign the accepting freelancer through a direct update.
4. The client can then save the style guide; the assigned freelancer can access the request and attachments. Other clients/workspaces remain isolated.
5. Project statuses are `Planning`, `In progress`, `In review`, and `Completed`. Owners select a status and integer progress from 0 to 100. These are project fields, distinct from request status. Archiving preserves history; task deletion requires explicit confirmation.

Rejection, cancellation, administrator assignment, reassignment, and developer approval are not current transitions. Add them through a reviewed contract/migration/UI/test change if the team requires them. A public Freelancer signup must not be described as invitation-only access.

## Data and migration ownership

- `profiles`: verified Auth identity and immutable account role.
- `freelancer_requests`, `wireframes`: own-client submissions and accepted assignment; staged publication.
- `clients`, `projects`, `tasks`, `messages`: freelancer-owned workspaces, linked-client read access, visible-task filtering, participant messages.
- `client_invitations`: hashed, expiring, email-matched single-use association tokens; no public table access.
- Migration `202612090001`: initial schema, grants, RLS, RPCs, triggers and private bucket.
- Migration `202612090002`: participant-only message feed with sender names.
- Migration `202612090003`: project INSERT/RETURNING visibility fix.
- Migration `202612110001`: preserve the client's project name during acceptance.
- Migration `202612110002`: eligible freelancer proposal details and wireframe access.
- Migration `202612110003`: lock accepted project identity fields.
- Migration `202612160001`: include scope, budget, timeline, and reference links in proposal details; reload the PostgREST schema cache.

Existing shared databases must use incremental migrations. The application does not run migrations at startup or reset a database. New schema changes must include policy and compatibility tests. See [setup](../supabase/README.md) and [validation evidence](../supabase/VALIDATION.md).

## Handoff to other cards

- Card 3: use `locals.accountAuth.registerClient/registerFreelancer`, preserve email confirmation and safe destinations; reconcile onboarding policy with this baseline.
- Card 4: use the request-scoped sign-in/sign-out/callback flow; do not create a second session implementation.
- Request screens: use the typed request repository in `contracts.ts` and the fields in `request-flow.js`; propagate 400/401/403/409/503 feedback.
- Project screens: use `/projects` server loads/actions and existing view models; enforce authorization on the server and in RLS.

Team approval and successful tests by other teammates are human outcomes. Record them on the board after they occur; code or documentation changes alone do not establish consensus.
