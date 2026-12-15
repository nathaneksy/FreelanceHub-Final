# Deployment and release

Target: a Render **Node web service** with Supabase PostgreSQL/Auth/Storage. This is an SSR application, not a static site. The repository contains `render.yaml`; a live service and CI run must be verified separately.

## 1. Database and Auth

Use the team's existing project for a shared classroom demo, or a separate empty project for a clean deployment. Apply missing migrations from `supabase/migrations` in filename order; a fresh database requires all six. Never reset the shared project. SQL Editor runs must be tracked by the team; do not rerun successful initial migrations. Test RLS locally before applying a future migration.

In **Authentication → Sign In / Providers**, enable Email and new-user signup. Standard email/password Auth supports Supabase's Free plan. Public release should enable email confirmation with working delivery; the default sender restricts recipients, so configure SMTP for wider classroom signups. Use controlled inboxes and test password recovery. See [Supabase setup](../supabase/README.md).

## 2. Render service

Connect [the GitHub repository](https://github.com/nathaneksy/FreelanceHub-Final) in Render and create a Blueprint from `render.yaml`, or configure the equivalent Node service manually:

| Setting        | Value                                                                     |
| -------------- | ------------------------------------------------------------------------- |
| Branch         | `main`                                                                    |
| Runtime / Node | Node / version in `.node-version`                                         |
| Build          | `npm ci --include=dev && npm run build`                                   |
| Start          | `npm start`                                                               |
| Health check   | `/api/health`                                                             |
| Auto-deploy    | **After CI Checks Pass**                                                  |
| Plan           | Free in the supplied Blueprint; sleeping/cold starts can delay first load |

Set environment values privately in Render:

- `SUPABASE_URL`: `https://YOUR-PROJECT.supabase.co` with no API suffix.
- `SUPABASE_PUBLISHABLE_KEY`: project publishable key, never service-role key.
- `HOST=0.0.0.0`; Render supplies `PORT`.
- Render provides `RENDER_EXTERNAL_URL`; Vite uses it as the canonical **build-time** origin. If using a custom domain, set `APP_ORIGIN=https://your-domain` before rebuilding. Do not use the old runtime `ORIGIN` variable for SvelteKit 3.
- `BODY_SIZE_LIMIT` defaults to `2M` in `npm start` to accommodate the bounded wireframe form.

Finish Render's service setup and verify the first deployment. For subsequent commits, the checks-pass trigger waits for CI. The first service connection and successful live deployment cannot be inferred from a YAML file. Database migrations remain an explicit release step, not an automatic startup operation.

In Supabase URL Configuration set the deployed Site URL, allow the exact `https://YOUR-HOST/auth/callback`, and retain exact local callbacks only while needed. Rebuild after changing canonical origin. Do not disable CSRF or add wildcard trusted origins to fix mismatched hosts.

Render references: [deploy behavior](https://render.com/docs/deploys), [Blueprint schema](https://render.com/docs/blueprint-spec).

## 3. Local production verification

PowerShell example (run from repository root):

```powershell
$env:APP_ORIGIN='http://127.0.0.1:5180'
npm run build
$env:PORT='5180'
$env:HOST='127.0.0.1'
$env:BODY_SIZE_LIMIT='2M'
node --env-file=.env build/index.js
```

Stop the server before rebuilding. Clear `APP_ORIGIN`, `PORT` and `HOST` after testing so normal development uses its own origin/port. The automated Playwright configs manage isolated local HTTP servers and forwarded protocol headers themselves. Their fixture accounts are local and disposable.

## 4. Release checklist

1. Review and merge the final QA branch into `main` through the team's PR workflow. Require CI **Validate** to pass; it includes browser workflows. GitHub branch protection is a separate remote setting.
2. Confirm the deployment uses that exact commit and `/api/health` returns `status: ok`, `mode: supabase`.
3. In separate browser profiles, test freelancer/client signup, confirmation, login/logout, invitation linking, project/task creation, client-visible/internal privacy, messages and project updates.
4. Test client proposal submission, private wireframe upload, selected freelancer acceptance, and style-guide persistence. Repeat acceptance must not create a second project.
5. Test forgot/reset password with real controlled inboxes, expired links and new-password login. Verify session refresh and signed image delivery on the actual host.
6. Review mobile/keyboard/focus behavior and rerun Lighthouse on the live URL after cold start. Local scores do not replace hosted measurements.
7. Record the real live demo URL in the submission portal alongside the GitHub URL. Do not invent a deployment URL.

If a release fails, restore the last known-good application commit through a normal revert/redeploy. Do not blindly roll back data migrations or reset shared records. Review database compatibility before app rollback.
