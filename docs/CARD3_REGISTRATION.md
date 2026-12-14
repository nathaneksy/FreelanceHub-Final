# Card 3: registration validation and account setup

Trello: https://trello.com/c/jevOkQW6/5-card-3-build-client-registration-and-developer-account-setup

## Status after integrating main

The shared backend now uses Supabase Auth and PostgreSQL. This branch preserves main's public Client/Freelancer selector and its separate server provider methods. It combines that flow with field validation, recoverable feedback, and pending submission states. Freelancer is a separate workspace role, not an administrator role.

Main's public freelancer signup differs from the original card's invitation/approval requirement. The team should reconcile the acceptance criteria before marking Card 3 complete. This merge does not introduce an invitation policy or claim public registration is client-only.

Implemented and retained:

- Server validation for name, email format, password bounds, and multipart field types before invoking authentication.
- Rejection of unsupported account types; omitted type defaults to client. Only name, email, password, and a safe return destination reach the selected provider method. Arbitrary IDs, invitations, and role metadata are not forwarded.
- Field-specific errors, retained name/email/account type, and no password in returned action data.
- Pending feedback and disabled submit button during enhanced submission.
- Supabase's mapped signup diagnostics, including email delivery and rate-limit feedback, plus generic handling of unexpected exceptions without exposing provider details.
- Main's confirmation-required flow, authentication callback, sessions, and role-specific safe redirects.
- A signed-in user cannot submit another registration request.

Route tests use provider stubs. SQL tests use local PGlite with catalog stubs. Neither proves hosted email delivery, session refresh, duplicate-account behavior, or complete signup. Those still need controlled hosted acceptance checks.

## Local setup and automated checks

Use Node 24, run `npm ci --include=dev`, and configure the ignored `.env` using `.env.example`. Never commit local environment values. See `supabase/README.md` for provider setup.

```sh
npm run validate
APP_ORIGIN=http://127.0.0.1:5180 npm run build
```

The existing preview browser suite expects an unconfigured backend. Start the production server with explicit empty provider settings to test that mode without editing `.env`:

```sh
SUPABASE_URL= SUPABASE_PUBLISHABLE_KEY= PORT=5180 HOST=127.0.0.1 npm start
```

Then run `npm run test:e2e` in another terminal. Stop the server before rebuilding or changing its environment.

The configured registration checks in `tests/registration.spec.js` submit only invalid forms, so they do not create accounts or send email. To run them, start the built server with the local `.env` loaded:

```sh
PORT=5180 HOST=127.0.0.1 node --env-file=.env build/index.js
E2E_AUTH_CONFIGURED=1 npx playwright test tests/registration.spec.js
```

## Manual checks with Supabase configured

1. Start `npm run dev -- --port 5174 --strictPort` if port 5173 belongs to another project. Open http://127.0.0.1:5174/register. Confirm the form offers Client and Freelancer, defaulting to Client.
2. Select Freelancer, submit invalid fields while bypassing browser validation, and confirm field errors and the selected type remain. Passwords must not appear in server response data.
3. Send a direct POST with `role=admin` or `role=developer`. Expect HTTP 400 and no provider signup. Client and Freelancer are supported intentionally under main's current policy.
4. In a dedicated test environment, register using an inbox you control. Configure the exact local `/auth/callback` URL in Supabase first. Complete required verification and check the correct destination and session.
5. Repeat with the same test email. Expect no second identity or changed role; check the provider's configured duplicate-signup response without assuming a specific email-enumeration policy.
6. Confirm mapped email/rate-limit errors and unexpected outages show recoverable feedback. Use stubs or a controlled test environment rather than deliberately exhausting the shared email quota.
7. Check both roles' workspace access and cross-account isolation. Follow the hosted checklist in `supabase/README.md`; UI visibility alone does not verify database permissions.

Record actual hosted results and obtain team agreement on developer onboarding before marking the card Done.
