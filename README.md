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

| Role | Email | Password |
| --- | --- | --- |
| Provincial Director (`admin`) | `jayasuriya@spid.gov.lk` | `SouthernWater@2026` |
| Technical Officer (`technical_officer`) | `nimal.fernando@spid.gov.lk` | `Officer@2026` |

Demo sessions are HMAC-signed cookies (`AUTH_SECRET`); no credentials are stored
in the browser. Remove `AUTH_MODE=demo` before deploying.

## Supabase setup

1. Create a Supabase project and copy the project URL and anon key into
   `.env.local` (see `.env.example`).
2. Run `supabase/schema.sql` in the SQL editor.
3. Create accounts from **Authentication → Users** (no public sign-up exists in
   the app). Set:
   - `app_metadata`: `{ "role": "admin" }` or `{ "role": "technical_officer" }`
   - `user_metadata`: `{ "full_name": "..." , "designation": "..." }`
4. Set **Site URL** and add `/auth/callback` to the redirect allow-list so
   password-reset links resolve.

With Supabase credentials present the app defaults to Supabase unless
`AUTH_MODE=demo` is set. A production build without credentials fails closed.

## Routes

| Route | Purpose |
| --- | --- |
| `/login` | Official sign-in (split-screen portal layout) |
| `/forgot-password` | Request a reset link |
| `/reset-password` | Set a new password after email verification |
| `/auth/callback` | Supabase PKCE code exchange |
| `/admin/dashboard` | Provincial Director dashboard |
| `/officer/dashboard` | Technical Officer dashboard |
| `/` | Role-based redirect |

`src/middleware.ts` refreshes Supabase sessions, enforces `@spid.gov.lk`
access, and blocks cross-role access. Accounts are created only by the Admin.

## Design system

- Palettes (50–900 CSS variables): primary `#0F4C81`, secondary `#0D9488`,
  tertiary `#0284C7`, neutral `#64748B`, danger `#B91C1C`.
- Fonts: Space Grotesk (headlines), IBM Plex Sans (body), JetBrains Mono
  (labels and field captions).
- Square government styling: 2–4px radii, flat borders, mono uppercase labels.

## Notes

- The former Horizon UI demo pages were moved to `.template-backup/` (excluded
  from the build) rather than deleted, so nothing was lost.
- Dashboard figures are illustrative sample data for the Galle, Matara and
  Hambantota command hubs; wire them to Supabase tables in the next phase.
- Consider adding rate limiting and MFA at the Supabase project level before
  production rollout.
