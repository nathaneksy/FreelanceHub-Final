> Historical December 11 evidence. For final December 15 results, see [the QA report](../docs/QA_REPORT.md).

# Backend validation — December 11, 2026

Branch: `feature/shared-backend-workflow`, based on main's merged Supabase integration. These results cover the Card 2 follow-up; registration changes in PR #2 are reviewed separately.

## Completed checks

- `npm run validate`: formatting passed, Svelte diagnostics reported zero errors/warnings, 30 server/provider/database tests passed, and the Node production build succeeded.
- All three SQL migrations execute against PGlite with minimal Supabase Auth/Storage catalog stubs. Policy checks cover anonymous private-table/RPC denial, immutable application roles after Auth metadata edits, cross-workspace isolation, internal tasks, forged request ownership, duplicate submission IDs, staged visibility, eligible single acceptance, project creation, client-owned style guides, email-matched single-use invitations, private uploads, and participant-only message feeds.
- Shared server guard tests cover anonymous/unsupported roles, forged actor IDs, owner-filtered project access, missing assignments, and denying mutations before database writes.
- Session tests cover stale identity removal, partial configuration, verified identity/profile role, expired identity, mismatched profiles, safe confirmation destinations, failed confirmation credentials, and provider logout success/failure. These use provider stubs rather than hosted Auth sessions.
- Browser regression: the five existing preview journeys and two new private-route checks passed in unconfigured mode. The two private-route checks also passed with Supabase configured. Tests submit no successful account or data mutations.
- `npm run backend:check` passed against the shared development project. The existing public directory RPC responded successfully; no directory rows or credentials were printed.
- The locally built app's `/api/health` returned HTTP 200, `status: ok`, `mode: supabase`, and a configured database result after its read-only RPC check.

The initial browser run exposed a test request-format mismatch: action redirects use a different representation when HTML is not requested. The new direct-POST test now sets `Accept: text/html`, matching a browser form navigation; both tests passed on rerun.

## Scope and remaining acceptance

No hosted database migration, account creation, email delivery, uploaded file or database mutation was performed for this follow-up. Existing migrations and the database were preserved.

A successful public RPC check does not verify every hosted migration or private policy. PGlite and provider stubs do not replace tests of real Auth email/PKCE, token refresh, logout cookies, PostgREST joins/upserts, private Storage signing, or multiple signed-in users. Run [the hosted checklist](README.md#5-hosted-acceptance-checklist) with controlled client and freelancer inboxes and record actual outcomes.

The provider choice is established by the merged Supabase backend. The route/role/request contract is now explicit in [the workflow handoff](../docs/BACKEND_WORKFLOW.md), but team consensus must be recorded by the team. In particular, public Freelancer signup differs from Card 3's original invitation/approval wording. Each teammate must run the connection check on their own computer; one successful local check cannot establish that everyone has connected.
