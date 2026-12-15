# Application API

FreelanceHub uses SvelteKit server loaders and form actions, rather than a duplicate REST backend. The pitch's proposed endpoints were refined into the routes below. Forms work with standard browser POSTs and progressive enhancement. Supabase's public schema remains protected by user-session grants/RLS.

## Accounts and reads

| Route / method          | Fields or behavior                                                                                                           | Access                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `GET /`                 | Homepage, freelancer directory, proposal form                                                                                | Public                                                                |
| `POST /?/request`       | `submissionId`, purpose/audience, optional personas/sitemap/wireframes, `preferredFreelancerId`, up to two `wireframeImages` | Client                                                                |
| `POST /register`        | `name`, `email`, `password`, `role=client\|freelancer`                                                                       | Signed out; creates real Auth account or confirmation-pending outcome |
| `POST /login`           | `email`, `password`                                                                                                          | Public; verified identity and safe destination                        |
| `POST /logout`          | Optional query `intent=switch-account`                                                                                       | Ends the session; switch returns to login                             |
| `GET /auth/callback`    | PKCE `code`, optional `sb_flow_id`                                                                                           | Exchanges and verifies provider session; safe destination only        |
| `POST /forgot-password` | `email`                                                                                                                      | Public; uniform response avoids account enumeration                   |
| `POST /reset-password`  | `password`, `confirmPassword`                                                                                                | Verified recovery session and matching recovery cookie                |
| `GET /projects`         | Query `view=overview\|clients\|projects\|settings` or `project=<uuid>`                                                       | Verified account; clients see only linked projects                    |
| `GET /workspace`        | Proposals for the current role                                                                                               | Verified account                                                      |
| `GET /demo`             | `role=client` or freelancer default; sample `project=1`                                                                      | Public, fictional, read-only                                          |
| `GET /api/health`       | Safe status/mode/backend summary; no record contents                                                                         | Public, read-only; 503 if configured DB check fails                   |

Registration names are 1–100 characters, email at most 254, passwords 8–1024. Login validates lengths before contacting Auth. Passwords are never returned in action data. New roles are validated explicitly and cannot be changed through profile metadata.

## Project actions

All use **`POST /projects?/mutate`**, with `kind` and the relevant fields. `id` identifies the edited item; `project_id` identifies the containing project. Ownership comes from the verified session, never a posted owner ID.

| `kind`                     | Fields                                                                                   | Access                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `profile`                  | `name`                                                                                   | Own verified profile                                    |
| `claim-invite`             | `token`                                                                                  | Client; Auth email must match invitation recipient      |
| `client` / `client-edit`   | `name`, `email`; edit adds `id`                                                          | Owning freelancer                                       |
| `client-archive`           | `id`                                                                                     | Owning freelancer                                       |
| `invite`                   | client `id`                                                                              | Owning freelancer; returns one-time invitation code     |
| `project`                  | `name`, `description`, `client_id`, `deadline`, `status`, `progress`                     | Freelancer; active client in same workspace             |
| `project-edit`             | `id`, `deadline`, `status`, `progress`                                                   | Owning freelancer; name/description/client remain fixed |
| `project-archive`          | `project_id`                                                                             | Owning freelancer                                       |
| `task` / `task-edit`       | `project_id`, `title`, `type=Task\|Milestone`, `due`, optional `visible`; edit adds `id` | Owning freelancer                                       |
| `task-toggle`              | `id`, `project_id`                                                                       | Owning freelancer                                       |
| `task-delete`              | `id`, `project_id`, `confirm=yes`                                                        | Owning freelancer; permanent                            |
| `message` / `message-edit` | `project_id`, `content`; edit adds `id`                                                  | Participant; editing requires author or owner           |
| `message-delete`           | `id`, `project_id`                                                                       | Message author or owner in the project                  |

Progress is an integer 0–100. Status is Planning, In progress, In review or Completed. Dates use valid `YYYY-MM-DD` values. Text fields reject files, blank required values and excessive length. Message text is 1–2000 characters. Internal tasks are filtered by RLS for client reads, including direct API requests.

## Proposal actions

| Route                                   | Fields                                                           | Result                                                                                            |
| --------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `POST /projects?/request&view=projects` | Homepage brief fields plus required `projectName` (max 200)      | Client proposal, then redirect to `/workspace#requests`                                           |
| `POST /workspace?/accept`               | `requestId`                                                      | Eligible freelancer atomically claims request and creates linked project; stale claim returns 409 |
| `POST /workspace?/saveStyleGuide`       | `requestId`, branding/typography/colors/elements (each max 3000) | Only the submitting client of an accepted request                                                 |

Purpose and audience are required; brief fields are at most 3000 characters. Submission IDs are UUID v4 and support retry without duplicate requests. Uploads allow up to two PNG/JPEG/WebP images, each 1–750 KiB, with matching file signatures. An upload is staged privately; the request becomes visible only after upload metadata is complete. Images get short-lived signed URLs after access checks.

## Database RPCs

`selectable_freelancers` exposes only public freelancer IDs/names. `freelancer_proposals` returns eligible proposal details; older schemas can fall back to `freelancer_request_summaries`. `accept_freelancer_request`, `save_request_style_guide`, `create_client_invitation` and `claim_client_invitation` enforce their role/ownership/transaction rules inside PostgreSQL. `project_message_feed` returns authorized conversation data and sender names without exposing unrelated profiles.

## Responses and security

Successful actions return feedback or redirect with HTTP 303. Validation returns 400; unavailable credentials 401; wrong role 403; inaccessible resources 404; stale acceptance 409; Auth rate limits 429; unavailable providers 503. Demo mutations return 503 intentionally. Cross-origin form submissions are rejected by SvelteKit CSRF checks. Expected 4xx/503 tests are not broken routes.

The application uses HTTP-only session cookies and database-owned roles. Do not send service-role keys or rely on UI controls to enforce permissions. Unknown provider errors show safe messages; signup logs retain only sanitized code/type/status, never raw credentials/provider messages.
