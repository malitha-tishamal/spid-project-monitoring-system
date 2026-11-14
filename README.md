# SPID Progress Management System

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

### Accounts

`.env.local` is wired to the project's Supabase instance (`AUTH_MODE=supabase`),
so sign-in uses real Supabase Auth accounts stored in `profiles`. Accounts are
created through `/register` and start as `pending` until the Provincial Director
or an Administrator approves them.

The repository also ships seeded demo identities. They are only available when
you explicitly set `AUTH_MODE=demo` (local demonstrations without a Supabase
project):

| Status | Role | District | Email | Password |
| --- | --- | --- | --- | --- |
| Active | Provincial Director | — (province-wide) | `jayasuriya@spid.gov.lk` | `SouthernWater@2026` |
| Active | Administrator | Galle | `chaminda.rajapaksa@spid.gov.lk` | `Admin@2026` |
| Active | Technical Officer | Matara | `nimal.fernando@spid.gov.lk` | `Officer@2026` |
| Active | Technical Officer | Galle | `kasun.silva@spid.gov.lk` | `Officer@2026` |
| Pending | Technical Officer | Hambantota | `dilani.perera@spid.gov.lk` | `Pending@2026` |
| Blocked | Technical Officer | Galle | `ruwan.jayawardena@spid.gov.lk` | `Officer@2026` |

Try the lifecycle in demo mode: register a new `@spid.gov.lk` address at
`/register`, sign in with the pending account to see `/pending-approval`, enter a
wrong password five times to trigger the lock-out, then approve or unblock the
account as the Provincial Director.

Demo sessions are HMAC-signed cookies (`AUTH_SECRET`); no credentials are stored
in the browser. Demo profiles live in memory on the dev server, so registered and
approved demo accounts reset on restart. Remove `AUTH_MODE=demo` before deploying.

## Roles and districts

| Role | Portal area | District |
| --- | --- | --- |
| `provincial_director` | `/admin/*` | Province-wide (none stored) |
| `admin` | `/admin/*` | Required: Galle, Matara or Hambantota |
| `technical_officer` | `/officer/*` | Required: Galle, Matara or Hambantota |

- The Provincial Director and Administrators share the same sign-in and the same
  governance area; there is no separate login.
- The sidebar footer shows the signed-in identity as `Provincial Director` for
  the Provincial Director, and `Administrator · Galle` (role and district) for an
  Administrator.
- The top header greeting shows `Hello, <name>` with the role, and the district
  for Administrators and Technical Officers.

## Registration

`/register` offers two role groups:

1. **Provincial Director / Admin** — a nested choice between Provincial Director
   and Administrator. Choosing Administrator reveals the district office select.
2. **Technical Officer** — always collects the district office.

Every field is validated on the client and re-validated on the server:

- Full legal name (letters, spaces, apostrophes, hyphens and dots, 3–80 characters)
- Official `@spid.gov.lk` email
- Sri Lankan mobile number (9 digits, no leading zero) and a required terms
  acceptance for the Department Data Protection & Archival Security Protocols
- District required for every role except Provincial Director
- Password 10+ characters with upper case, lower case, number and symbol, plus a
  matching confirmation

## Account lifecycle

| Status | Can sign in | Set by |
| --- | --- | --- |
| `pending` | No — redirected to `/pending-approval` | `/register` |
| `active` | Yes | Governance approval, unblock, or reactivation |
| `blocked` | No | Five consecutive failed sign-ins, or governance action |
| `rejected` | No | Governance rejection |
| `deactivated` | No | Governance deactivation (e.g. transferred officer) |

- Every new registration waits for the Provincial Director or an Administrator;
  there is no self-activation.
- Five failed attempts lock the account. The warning starts on attempt three
  ("2 attempts remaining") and the fifth failure returns the generic blocked
  message. A blocked account stays blocked even with the correct password or
  after a password reset until it is unblocked.
- Unknown emails always receive the same generic error, and all auth messages
  live in `src/lib/messages.ts` so wording cannot drift.
- Governance accounts cannot demote or deactivate themselves, and the last active
  governance account (Provincial Director or Administrator) cannot be demoted or
  deactivated.
- Every attempt, approval, block, reset request and sign-out is written to
  `auth_audit_log`, readable only by active governance accounts (RLS).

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

## Theme

- Light-first design with a blue accent (`#2563EB`), soft gradient backgrounds,
  rounded cards, pill navigation and rounded inputs.
- Dark mode via Tailwind's class strategy: the floating toggle in the bottom-right
  corner persists the choice in `localStorage['spid-theme']`, and an inline script
  applies it before paint so there is no flash.
- Colours are CSS variables in `src/app/globals.css` (`--color-primary-*`,
  `--portal-*`), with a `.dark` block overriding every scale.

## Supabase setup

1. Copy the project URL and publishable key (`sb_publishable_…`) from
   **Project Settings → API keys** into `.env.local` (see `.env.example`); the
   legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` name still works. Add the secret key
   (`sb_secret_…` or the legacy service-role key) as
   `SUPABASE_SERVICE_ROLE_KEY` — server-only — and a 32+ character
   `SESSION_SECRET`.
2. Run `supabase/schema.sql`, then in order:
   `supabase/migrations/202611130001_account_lifecycle.sql` and
   `supabase/migrations/202611130002_roles_districts.sql`. Run section 1 of the
   second migration (`ALTER TYPE … ADD VALUE 'provincial_director'`) on its own
   before the rest.
3. Seed the first identities (Provincial Director, Administrators, Technical
   Officers and lifecycle test cases):

   ```bash
   npm run seed:accounts
   ```

   The script creates confirmed Supabase Auth users and upserts the matching
   `profiles` rows (roles, districts, active/pending/blocked status). It is
   idempotent and only talks to the server — the secret key never reaches the
   browser. Alternatively create `jayasuriya@spid.gov.lk` manually under
   **Authentication → Users** and run the commented bootstrap block at the end
   of `202611130002_roles_districts.sql`; without a Provincial Director nobody
   can approve anyone. **Delete the seeded accounts before production.**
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
| `/login` | Official sign-in (centered portal card) |
| `/register` | Request an account (role group, district, status `pending`) |
| `/pending-approval` | Holding page while an account awaits approval |
| `/forgot-password` | Request a reset link |
| `/reset-password` | Set a new password after email verification |
| `/auth/callback` | Supabase PKCE code exchange |
| `/admin/dashboard` | Governance dashboard (Provincial Director and Administrators) |
| `/admin/users` | User Management: approve (with role and district), reject, block, unblock, reactivate, change role, send reset |
| `/admin/audit-log` | Security Logs & Audit Trail (governance read only) |
| `/officer/dashboard` | Technical Officer dashboard |
| `/` | Role-based redirect |

`src/middleware.ts` refreshes Supabase sessions, enforces `@spid.gov.lk`
access, applies status rules, blocks cross-role access, and sets security
headers.

## Verification checklist

- Register a new official → lands on `/pending-approval` after the confirmation
  link; signing in before approval stays on `/pending-approval`.
- Registering an Administrator requires a district; registering a Provincial
  Director clears and disables the district field.
- Five wrong passwords → remaining-attempts warnings from attempt three, then a
  blocked message; the correct password still fails; an unblock restores access.
- Unknown email → generic invalid-credentials toast (no account disclosure).
- A Technical Officer opening `/admin/users` is redirected with the permission
  toast, and a direct server-action call is rejected.
- Approving a pending request stores the chosen role and district; the sidebar
  and topbar show `Administrator · Galle` for that account.
- Governance accounts cannot target themselves, and the last active governance
  account cannot be demoted or deactivated.
- `npm run dev`, sign in, and leave the tab idle for 15 minutes → sign-in screen;
  wait for the five-minute modal and extend with the password, or use "Sign out
  now". "Sign out everywhere" ends every device's refresh tokens.
- Theme toggle persists across reloads in light and dark mode at 1440px and
  390px.
- Audit log records sign-in, failed attempts, block, approval and rejects;
  non-governance accounts cannot read the table.

## Design system

- Palettes (50–900 CSS variables): primary blue `#2563EB`, secondary teal
  `#0D9488`, tertiary sky `#0284C7`, neutral slate `#64748B`, danger `#DC2626`.
- Fonts: Space Grotesk (headlines), IBM Plex Sans (body), JetBrains Mono
  (labels and field captions).
- Rounded card styling: 8–28px radii, 1px hairline borders, soft shadows and
  pill navigation; dark-mode variants for every surface.
- Notifications use sonner: teal success, danger error (7s), sky info,
  amber warning (5s by default).

## Notes

- The former Horizon UI demo pages were moved to `.template-backup/` (excluded
  from the build) rather than deleted, so nothing was lost.
- Dashboard figures are illustrative sample data for the Galle, Matara and
  Hambantota command hubs; wire them to Supabase tables in the next phase.
- Demo mode keeps audit entries in memory; Supabase mode persists them in
  `public.auth_audit_log`.
