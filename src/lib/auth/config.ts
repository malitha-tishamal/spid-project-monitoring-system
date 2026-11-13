export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** Supabase now issues publishable keys (`sb_publishable_…`); legacy anon keys still work. */
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'http://localhost:3000';

export const DEMO_COOKIE = 'spipms_demo_session';

export const MAX_FAILED_ATTEMPTS = 5;
export const ATTEMPTS_WARNING_THRESHOLD = 3;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function isServiceRoleConfigured(): boolean {
  return isSupabaseConfigured() && Boolean(SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Demo mode keeps the portal runnable before a Supabase project is attached.
 * It is enabled explicitly (AUTH_MODE=demo) or implicitly only outside
 * production when Supabase credentials are absent. Without AUTH_MODE=demo a
 * production build always uses Supabase and fails closed.
 */
export function isDemoMode(): boolean {
  if (process.env.AUTH_MODE === 'demo') return true;
  if (process.env.AUTH_MODE === 'supabase') return false;
  return process.env.NODE_ENV !== 'production' && !isSupabaseConfigured();
}

export function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET ?? process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV !== 'production') {
    return secret && secret.length >= 16 ? secret : 'spipms-local-session-secret-32chars';
  }
  return null;
}

/** Kept for the signed demo session cookie. */
export function getAuthSecret(): string | null {
  return getSessionSecret();
}

export function getSiteUrl(origin?: string | null): string {
  return origin ?? SITE_URL;
}
