# ADR 002: Isolated workflow tests and deployment after CI

- **Project:** FreelanceHub
- **Status:** Accepted for repository configuration; hosted connection requires verification
- **Date:** 2026-12-15

## Context

Committed merge markers broke requests before routes could load. Prior CI did not run browser workflows. Using shared Supabase data for every PR would require secrets and could pollute team records.

## Decision

Run source/type checks, unit/PostgreSQL permission tests and production-browser Playwright suites in GitHub Actions; configure Render to deploy `main` after CI checks pass.

## Rationale

Source checks reject unresolved merge markers, unchecked runtime JavaScript, suppressed checking and explicit `any`. PostgreSQL tests validate actual SQL/RLS. Public browser tests cover navigation, responsiveness, access denial and WCAG rules. Authenticated tests exercise forms, cookies and real RLS through a local Supabase HTTP-contract fixture without hosted secrets.

## Consequences and risks

The fixture does not certify hosted email, cryptographic token validation/refresh or Storage. Use the hosted acceptance checklist with controlled accounts before submission. Automated accessibility audits supplement manual keyboard/screen-reader review; they cannot certify WCAG compliance. Lighthouse results vary by machine and hosting.

Render needs a one-time repository connection, environment settings, migrations and Auth callbacks. `render.yaml` records the checks-pass trigger; its presence does not prove a service is deployed. Keep secrets out of Git and browser artifacts. Main merges retain the team's review process.

## Alternatives

Unit-only CI lacks browser integration coverage. Running every PR against shared hosted data adds credential, concurrency and cleanup risks. A separate staging Supabase project can later add provider acceptance checks while isolated PR tests stay deterministic.
