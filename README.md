# SPIPMS

Centralized Irrigation Project Monitoring & Digital Asset Management Platform for
the Southern Provincial Irrigation Department, Sri Lanka.

Next.js 15 (App Router) · TypeScript · Tailwind CSS · Supabase Auth via `@supabase/ssr`.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. The portal redirects to `/login` when there is no
session.

### Local demo accounts

The checked-in `.env.local` enables `AUTH_MODE=demo`, so the portal runs without
a Supabase project. These seeded identities are for local demonstration only:

| Status | Role | Email | Password |
| --- | --- | --- | --- |
| Active | Provincial Director (`admin`) | `jayasuriya@spid.gov.lk` | `SouthernWater@2026` |
| Active | Technical Officer | `nimal.fernando@spid.gov.lk` | `Officer@2026` |
| Active | Technical Officer | `kasun.silva@spid.gov.lk` | `Officer@2026` |
| Pending | Technical Officer | `dilani.perera@spid.gov.lk` | `Pending@2026` |
| Blocked | Technical Officer | `ruwan.jayawardena@spid.gov.lk` | `Officer@2026` |

Try the lifecycle in demo mode: register a new `@spid.gov.lk` address at
`/register`, sign in with the pending account to see `/pending-approval`, enter a
wrong password five times to trigger the lock-out, then approve or unblock the
account as the Provincial Director.

Demo sessions are HMAC-signed cookies (`AUTH_SECRET`); no credentials are stored
in the browser. Demo profiles live in memory on the dev server, so registered and
approved demo accounts reset on restart. Remove `AUTH_MODE=demo` before deploying.

## Account lifecycle

| Status | Can sign in | Set by |
| --- | --- | --- |
| `pending` | No — redirected to `/pending-approval` | Public `/register` (role defaults to `technical_officer`) |
| `active` | Yes | Admin approval, unblock, or reactivation |
| `blocked` | No | Five consecutive failed sign-ins, or admin action |
| `rejected` | No | Admin rejection |
| `deactivated` | No | Admin deactivation (e.g. transferred officer) |

- Every new registration waits for the Provincial Director; there is no
  self-activation.
- Five failed attempts lock the account. The warning starts on attempt three
  ("2 attempts remaining") and the fifth failure returns the generic blocked
  message. A blocked account stays blocked even with the correct password or
  after a password reset until an admin unblocks it.
- Unknown emails always receive the same generic error, and all auth messages
  live in `src/lib/messages.ts` so wording cannot drift.
- Admins cannot block, deactivate or demote themselves, and the last active
  Provincial Director cannot be demoted or deactivated.
- Every attempt, approval, block, reset request and sign-out is written to
  `auth_audit_log`, readable only by active admins (RLS).

## Sessions & security

- Hard session limit: **1 hour** from sign-in (`SESSION_SECRET`-signed
  `spid_session_started` cookie).
- Idle timeout: **15 minutes** without a page request
  (`spid_last_activity`); any request slides the idle window, never the hard
  limit.
- A `SessionTimer` appears five minutes before expiry and requires the password
  again to extend, or signs out immediately. The dialog cannot be dismissed
  without a choice.
- "Remember official email on this device" stores only the email in
  `localStorage`; the password is never persisted.
- Middleware order: static assets → public routes → Supabase `getUser` → signed
  session cookies → profile status → role guard (with a permission toast) →
  auth-entry redirect → security headers and `Cache-Control: no-store`.
- Every server action re-checks the caller's session and role; middleware is
  defence in depth, not the only gate. The service-role key is imported only by
  `src/lib/supabase/admin.ts` (`server-only`).

## Supabase setup

1. Create a Supabase project and copy the URL and anon key into `.env.local`
   (see `.env.example`). Add `SUPABASE_SERVICE_ROLE_KEY` (server-only) and a
   32+ character `SESSION_SECRET`.
2. Run `supabase/schema.sql`, then
   `supabase/migrations/202611130001_account_lifecycle.sql` in the SQL editor.
   The migration adds statuses, failed-attempt counters, approval fields, the
   audit log and its admin-only RLS.
3. Bootstrap the first Provincial Director: create
   `jayasuriya@spid.gov.lk` under **Authentication → Users**, then run the
   commented bootstrap block at the end of the migration (it grants
   `app_metadata.role = "admin"` and creates an active profile). Without this
   step nobody can approve anyone.
4. Set **Site URL** and add `/auth/callback` to the redirect allow-list — it is
   used for confirmation and password-reset links.
5. In **Authentication → Sessions**, set the session time-to-live to at least
   1 hour and enable refresh-token rotation. The app enforces its own 1-hour
   hard limit and 15-minute idle timeout on top of Supabase's settings.
6. Optionally enable MFA and rate limiting at the project level before
   production rollout.

With Supabase credentials present the app defaults to Supabase unless
`AUTH_MODE=demo` is set. A production build without credentials fails closed.

## Routes

| Route | Purpose |
| --- | --- |
| `/login` | Official sign-in (split-screen portal layout) |
| `/register` | Request an account (status `pending`) |
| `/pending-approval` | Holding page while an account awaits approval |
| `/forgot-password` | Request a reset link |
| `/reset-password` | Set a new password after email verification |
| `/auth/callback` | Supabase PKCE code exchange |
| `/admin/dashboard` | Provincial Director dashboard (pending approvals card) |
| `/admin/users` | User Management: approve, reject, block, unblock, reactivate, change role, send reset |
| `/admin/audit-log` | Audit & Compliance trail (admin read only) |
| `/officer/dashboard` | Technical Officer dashboard |
| `/` | Role-based redirect |

`src/middleware.ts` refreshes Supabase sessions, enforces `@spid.gov.lk`
access, applies status rules, blocks cross-role access, and sets security
headers.

## Verification checklist

- Register a new official → lands on `/pending-approval` after the confirmation
  link; signing in before approval stays on `/pending-approval`.
- Five wrong passwords → remaining-attempts warnings from attempt three, then a
  blocked message; the correct password still fails; an admin unblock restores
  access.
- Unknown email → generic invalid-credentials toast (no account disclosure).
- A technical officer opening `/admin/users` is redirected with the permission
  toast, and a direct server-action call is rejected.
- Admin cannot target themselves, and the last active admin cannot be demoted
  or deactivated.
- `npm run dev`, sign in, and leave the tab idle for 15 minutes → sign-in screen;
  wait for the five-minute modal and extend with the password, or use "Sign out
  now". "Sign out everywhere" ends every device's refresh tokens.
- Audit log records sign-in, failed attempts, block, approval and rejects;
  non-admins cannot read the table.

## Design system

- Palettes (50–900 CSS variables): primary `#0F4C81`, secondary `#0D9488`,
  tertiary `#0284C7`, neutral `#64748B`, danger `#B91C1C`.
- Fonts: Space Grotesk (headlines), IBM Plex Sans (body), JetBrains Mono
  (labels and field captions).
- Square government styling: 2–4px radii, flat borders, mono uppercase labels.
- Notifications use sonner: teal success, danger error (7s), tertiary info,
  amber warning (5s by default).

## Notes

- The former Horizon UI demo pages were moved to `.template-backup/` (excluded
  from the build) rather than deleted, so nothing was lost.
- Dashboard figures are illustrative sample data for the Galle, Matara and
  Hambantota command hubs; wire them to Supabase tables in the next phase.
- Demo mode keeps audit entries in memory; Supabase mode persists them in
  `public.auth_audit_log`.
