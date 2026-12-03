# Card 3: client registration and developer access

Trello: https://trello.com/c/jevOkQW6/5-card-3-build-client-registration-and-developer-account-setup

## Status

Partial implementation awaiting card 2. The team has not decided the authentication provider or whether developer access uses invitations or approval. Existing contracts call developers `freelancer`; do not rename persisted roles or choose an onboarding policy without the shared design decision. Supabase is mentioned in the request-flow handoff, but no provider is bound in `hooks.server.js`.

This change improves the existing registration route, without provisioning accounts in fixtures or enabling a mock authentication service in the running application.

Implemented:

- Server validation for name, email format, and password bounds, including forged POSTs and multipart field types.
- Field-specific errors, retained name/email, and no password in returned action data.
- Pending submit feedback and prevention of repeated button clicks while enhanced submission is pending.
- Safe provider rejection and exception feedback; confirmation-required responses stay on the verification instructions.
- Public inputs are explicitly selected before invoking `registerClient`; posted roles, IDs, invitations, and metadata are not forwarded.
- Existing safe return-to behavior and workspace destination are preserved.

Still required before this card is complete:

- Card 2 decision and reviewed provider/schema/role contracts.
- Actual server-controlled client role provisioning in that provider, with database/provider enforcement against direct API escalation.
- Agreed developer invitation/approval implementation, including the authority allowed to approve/invite and replay/email-mismatch handling.
- Email verification callback, session cookies, verified identity lookup, and coordination with card 4's login flow.
- Real-provider tests for successful signup, duplicate signup, email verification, dashboard access, and prevention of developer access through public registration.

The `signed-in`, `confirmation-required`, and `rejected` test responses are adapter stubs. They prove route behavior, not real registration, duplicate detection, role storage, or email delivery. The adapter must return `signed-in` only after its required verification and session setup have succeeded. Unexpected outcomes must not be treated as success. Return a generic rejection for duplicates where account-enumeration policy requires it.

## Automated checks

Use Node 24 and the committed lockfile:

```sh
npm ci
npm run validate
APP_ORIGIN=http://127.0.0.1:5180 npm run build
PORT=5180 HOST=127.0.0.1 npm start
```

In a second terminal in the repository:

```sh
npx playwright install chromium
npm run test:e2e
```

Stop the server with Ctrl+C when finished. Stop it before rebuilding. `APP_ORIGIN` is a build-time setting; use a matching server origin for production browser tests.

## Manual checks now (unconfigured preview)

```sh
npm run dev
```

1. Open http://127.0.0.1:5173 and choose **Create an account**. Expect `/register` and **Registration is coming next.** Account creation must remain unavailable; this is not a successful registration test.
2. Open `/register?role=developer`. It must not enable a form or developer access.
3. Open `/workspace` without authentication. Expect a redirect to `/login`.
4. On the homepage, enter a fictional freelancer request and submit. Follow **Create an account**, then **Log in**, then **Back to your request draft**. Confirm the draft remains in that tab.
5. Try the public homepage and registration notice at desktop and mobile widths; check keyboard access to links and no horizontal overflow.

## Manual acceptance checks after cards 2 and 4 are connected

Use a dedicated test provider/project, fictional data, and an email inbox under your control. Do not use another person's email or production accounts.

| Case                  | Steps                                                                                                                         | Expected outcome                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| New client            | Submit a new name, email, and valid password; complete required verification.                                                 | Provider stores a client role on the server; a verified session reaches `/workspace`.                                    |
| Invalid inputs        | Submit blank/long name, malformed email, short/blank password. Also repeat via a direct POST that bypasses browser checks.    | Server rejects invalid values; clear field errors; name/email remain; password is never returned.                        |
| Duplicate account     | Register the same test email again.                                                                                           | No second identity or role change; safe rejection/confirmation behavior per the provider's enumeration policy; no crash. |
| Provider failure      | Simulate a rejected response and an unavailable provider in a test environment.                                               | Recoverable feedback, no false success, no provider details or password exposed.                                         |
| Email verification    | Test valid, expired, and reused confirmation links.                                                                           | Required verification cannot be skipped; only a valid verified account receives a session.                               |
| Public role injection | Add `role=developer`, `role=freelancer`, or role metadata using browser Network tools; repeat against any public auth API.    | Account remains client or request is rejected; developer-only resources remain forbidden.                                |
| Developer onboarding  | Follow the agreed invitation or approval procedure; also try unauthorized approval, mismatched email, expiration, and replay. | Only authorized, valid onboarding grants the server-controlled developer role.                                           |
| Accessibility         | Use keyboard only, inspect labels/error associations, and submit at mobile width.                                             | Fields and messages remain readable and operable; pending submission is apparent.                                        |

Record actual outcomes and evidence before moving the card to Done. None of the real-provider cases is verified by the preview-only application.
