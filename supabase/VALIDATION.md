# Local validation — December 9, 2026

No hosted Supabase project or credentials were available. No remote database, Auth configuration, or storage bucket was changed.

- `npm run validate` passed: formatting, Svelte diagnostics (zero errors/warnings), 14 unit/database tests, and Node production build.
- Both migrations execute against PGlite's PostgreSQL engine with minimal Supabase Auth/Storage catalog stubs. Tests cover protected profile roles, cross-workspace reads/writes, internal task filtering, staged request visibility, eligible single acceptance, project creation, client-owned style guides, email-matched single-use invitations, private upload paths, attachment access before/after acceptance, and participant-only message names.
- Provider tests verify server-verified identity/database role rather than mutable Auth metadata, signup role/confirmation handling, and rejecting client owner-only mutations. Existing team request/draft/style-guide tests remain intact and pass.
- All five existing browser tests passed without configuration: public desktop/mobile homepage, request draft preservation, protected workspace, public demo, disabled demo writes, and responsive layout. This is regression evidence for the unconfigured application, not hosted authentication evidence.
- Health in unconfigured mode returned HTTP 200 with explicit `not_configured` backend fields. No real credentials were created or printed.

Pending: run the live checklist in [README.md](README.md) after creating a new project, applying migrations, setting the URL/publishable key, and configuring Auth redirect URLs. In particular, real Auth email/PKCE callbacks, refresh/logout, PostgREST grants/upserts/joins/RPCs, Storage upload/signing, and multi-user browser journeys still require hosted testing. Local role-policy tests do not replace these checks.
