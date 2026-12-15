# ADR 001: SvelteKit and Supabase

- **Project:** FreelanceHub
- **Status:** Accepted (existing team stack, recorded during final QA)
- **Date:** 2026-12-15

## Context

The team selected its Svelte/SvelteKit bakeoff stack for freelancer/client workspaces, accounts, tasks and communication. Persistence must work across team clones and deployments. Ownership and client visibility must be enforced beyond UI controls.

## Decision

Use SvelteKit 3 and Svelte 5 with strict TypeScript as one full-stack Node application, backed by Supabase PostgreSQL, Auth and private Storage.

## Rationale

Server loaders/actions centralize validation and authorization. Reusable Svelte components support both roles. PostgreSQL constraints, grants, RLS and atomic RPCs enforce invitation, assignment and visibility rules. Supabase email/password Auth supports the free development budget and avoids custom credential storage.

Final QA's local production Lighthouse measurements were 93–100 for performance and 100 for accessibility across four representative routes. Strict diagnostics and SQL permission tests are reproducible. These support readiness of this implementation; they do not replace missing historical bakeoff comparisons or guarantee hosted scores.

## Consequences and risks

The team owns migrations, schema types, provider settings and hosted acceptance checks. Callback origins and email delivery require configuration. Free hosting cold starts can affect perceived speed. Mitigate through versioned migrations, permission tests, minimal runtime dependencies and CI. The team's existing project-name/description/client lock remains; changing that product decision requires UI, server and grants to change together.

## Alternatives

SQLite and JSON stores served local prototypes but do not supply the desired shared hosted backend and RLS. Separate frontend/backend repositories add coordination for this course-sized team; server modules remain clearly separated inside SvelteKit. Other bakeoff frameworks were considered previously; no unrecorded comparison score is asserted here.
