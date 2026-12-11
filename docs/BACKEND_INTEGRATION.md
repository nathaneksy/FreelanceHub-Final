# Backend integration handoff

Supabase Auth, PostgreSQL, private Storage and server-side providers are implemented. The shared development database is reachable from this checkout. The current contracts and remaining team decisions are documented in [Backend workflow (Card 2)](BACKEND_WORKFLOW.md).

- [Local setup and migrations](../supabase/README.md)
- [Validation evidence and hosted acceptance limits](../supabase/VALIDATION.md)
- [Typed account/request provider contracts](../src/lib/server/contracts.ts)
- [Request fields and safe return destinations](../src/lib/request-flow.js)
- [Session binding](../src/lib/server/session.js)
- [Shared access checks](../src/lib/server/access.js)

Providers are bound to the verified user on each request. Do not pass form-submitted identities to them. Keep provider calls in server modules. Real mutations use the shared Supabase database and RLS; the fictional `/demo` stays read-only.

Public registration currently permits Client and Freelancer accounts. Client invitations associate a client with a workspace and are not developer invitations. The team must reconcile this baseline with Card 3's original developer invitation/approval wording before treating onboarding acceptance as complete.

The original project specification remains the product contract. Additional proposed fields, password recovery, rejection/cancellation and richer notifications should be tracked separately and implemented with reviewed schema/role contracts.
