# Architecture

FreelanceHub is one SvelteKit full-stack Node application. Svelte components render the interface; server loaders/actions validate inputs and use request-scoped Supabase adapters. Supabase provides PostgreSQL, Auth and private Storage.

```mermaid
flowchart LR
  Browser[Svelte components] -->|HTTPS loaders and actions| Kit[SvelteKit Node SSR]
  Kit --> Hook[Server-verified identity and cookie refresh]
  Hook --> Auth[Supabase Auth]
  Kit --> Guards[Validation and role/ownership guards]
  Guards --> Adapter[Typed server adapters]
  Adapter --> DB[(PostgreSQL: constraints, grants, RLS, RPCs)]
  Adapter --> Storage[Private wireframes bucket]
  CI[GitHub Actions checks and browser tests] -->|checks pass on main| Render[Render service]
  Render --> Kit
```

## Source boundaries

- `src/hooks.server.ts` and `lib/server/session.ts` bind cookie-backed providers to a verified Auth identity and database role. The legacy `fh_session` cookie is not trusted.
- `src/app.d.ts`, `lib/models.ts`, `lib/server/contracts.ts` and `lib/server/database.types.ts` define strict types for locals, component data, providers and database schema. `result<T>`, `Partial`, `Pick`, `Parameters`, `Record` and `Awaited` provide reusable contracts without explicit `any`.
- `lib/server/access.ts`, `projects.ts` and `freelancer-requests.ts` enforce actors, roles, validation and safe destinations. Provider code is server-only.
- `lib/views/WorkspaceLayout.svelte` supplies navigation. Dashboard, Clients, Profile, ProjectDetails and ProjectProposal compose `Action`, `Field`, `ProjectForm`, `WorkForm` and `FreelancerRequest`.
- `/demo` is fictional and rejects writes. `/api/health` performs a read-only RPC check.

## Relationships

```mermaid
erDiagram
  AUTH_USER ||--|| PROFILE : has
  PROFILE ||--o{ CLIENT : owns
  PROFILE o|--o{ CLIENT : links
  CLIENT ||--o{ PROJECT : commissions
  PROFILE ||--o{ PROJECT : manages
  PROJECT ||--o{ TASK : contains
  PROJECT ||--o{ MESSAGE : contains
  PROFILE ||--o{ MESSAGE : sends
  PROFILE ||--o{ FREELANCER_REQUEST : submits
  FREELANCER_REQUEST o|--o| PROJECT : creates
  FREELANCER_REQUEST ||--o{ WIREFRAME : attaches
  CLIENT ||--o{ CLIENT_INVITATION : invites
```

Persisted IDs are UUIDs. Composite client/owner foreign keys keep projects in their freelancer workspace. Constraints enforce valid roles, status, progress, required text and request state. Archiving preserves history. Ordered migrations are committed and never run automatically at application startup.

## Permissions

Freelancers manage their own clients, projects and tasks. Linked clients read their projects and visible tasks, and participate in conversations. Only message authors or workspace owners can edit/delete a message. Editable Auth metadata cannot change a database-owned role. Column grants prevent changes to ownership, roles and the team's locked project identity fields.

Invitation RPCs validate the signed-in client's Auth email, expiration and a hashed, one-time code. Proposal acceptance atomically claims an eligible request, links a client and creates a project; repeat acceptance fails. Uploads are private and authorized requests get short-lived signed URLs. Eligible freelancers can read proposal details through the proposal-specific policy.

The app uses the publishable key plus user sessions, never a service-role key. Authenticated responses are private/no-store and CSRF protection stays enabled. Production uses a canonical HTTPS origin. Isolated HTTP test servers explicitly configure the forwarded protocol header; that is not an authentication bypass.

## Errors and tests

Validation returns 400; access returns 401/403/404 or login redirects; stale acceptance returns 409; provider outages return recoverable 503 feedback. Passwords and raw provider messages never appear in form feedback. Signup diagnostics log sanitized code/type/status only.

Unit tests cover validation, routes and provider guards. PGlite runs the actual PostgreSQL migrations and RLS with minimal Auth/Storage catalog stubs. Playwright runs production pages and an isolated HTTP fixture backed by those migrations. `tests/support` is never imported by application code or deployed. This fixture validates exercised API contracts, not real Supabase email, cryptographic verification/refresh or Storage delivery; those require hosted acceptance testing.
