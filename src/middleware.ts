import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  DEMO_COOKIE,
  isDemoMode,
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
} from '@/lib/auth/config';
import { verifyDemoSession } from '@/lib/auth/demo-token';
import {
  isAdminRole,
  isRole,
  ROLE_HOME,
  roleFromMetadata,
  type Role,
} from '@/lib/auth/roles';
import { isAccountStatus, type AccountStatus } from '@/lib/auth/status';
import {
  ACTIVITY_COOKIE,
  createActivityStamp,
  SESSION_COOKIE,
  sessionCookieOptions,
  validateSession,
} from '@/lib/session';

const PUBLIC_ROUTES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/auth/callback',
  '/pending-approval',
]);

const AUTH_ENTRY = new Set(['/login', '/register']);
const PROTECTED_PREFIXES = ['/admin', '/officer'];

type RedirectParams = Record<string, string>;

function isProtected(pathname: string): boolean {
  return pathname === '/' || PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  const supabaseOrigin = SUPABASE_URL ? new URL(SUPABASE_URL).origin : '';
  const connect = ["'self'", supabaseOrigin].filter(Boolean).join(' ');
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `img-src 'self' data: blob:${supabaseOrigin ? ` ${supabaseOrigin}` : ''}`,
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    process.env.NODE_ENV === 'development'
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'",
    `connect-src ${connect}${process.env.NODE_ENV === 'development' ? ' ws: wss:' : ' wss:'}`,
  ].join('; ');

  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

function redirectTo(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
  options: { next?: string; params?: RedirectParams } = {},
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  if (options.next) url.searchParams.set('next', options.next);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    url.searchParams.set(key, value);
  }

  const redirected = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirected.cookies.set(cookie));
  return applySecurityHeaders(redirected);
}

function clearAuthCookies(request: NextRequest, response: NextResponse): void {
  const names = new Set([DEMO_COOKIE, SESSION_COOKIE, ACTIVITY_COOKIE]);
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) names.add(cookie.name);
  }
  for (const name of names) {
    response.cookies.set(name, '', { maxAge: 0, path: '/' });
  }
}

async function logSessionExpired(email: string | undefined, userId: string | undefined) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !email) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/auth_audit_log`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        user_id: userId ?? null,
        email: email.toLowerCase(),
        event: 'session_expired',
        user_agent: 'middleware',
      }),
    });
  } catch {
    // Never block a request on audit logging.
  }
}

type ResolvedAuth = {
  role: Role | null;
  status: AccountStatus | null;
  userId?: string;
  email?: string;
};

function guard(
  request: NextRequest,
  response: NextResponse,
  auth: ResolvedAuth,
): NextResponse {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/') {
    return redirectTo(request, response, auth.role ? ROLE_HOME[auth.role] : '/login');
  }

  if (AUTH_ENTRY.has(pathname) && auth.role && auth.status === 'active') {
    return redirectTo(request, response, ROLE_HOME[auth.role]);
  }

  if (pathname.startsWith('/admin') && !isAdminRole(auth.role)) {
    return auth.role
      ? redirectTo(request, response, ROLE_HOME[auth.role], { params: { error: 'denied' } })
      : redirectTo(request, response, '/login', { next: pathname + search });
  }

  if (pathname.startsWith('/officer') && auth.role !== 'technical_officer') {
    return auth.role
      ? redirectTo(request, response, ROLE_HOME[auth.role], { params: { error: 'denied' } })
      : redirectTo(request, response, '/login', { next: pathname + search });
  }

  return applySecurityHeaders(response);
}

async function handleDemo(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });
  const token = request.cookies.get(DEMO_COOKIE)?.value;
  const session = token ? await verifyDemoSession(token) : null;
  const auth: ResolvedAuth = {
    role: session?.role ?? null,
    status: session ? 'active' : null,
    userId: session?.sub,
    email: session?.email,
  };

  if (!isProtected(pathname)) {
    return guard(request, response, auth);
  }

  if (!session) {
    return redirectTo(request, response, '/login', { next: pathname + request.nextUrl.search });
  }

  const validation = await validateSession(
    request.cookies.get(SESSION_COOKIE)?.value,
    request.cookies.get(ACTIVITY_COOKIE)?.value,
    session.sub,
  );

  if (!validation.ok) {
    response = NextResponse.next({ request });
    clearAuthCookies(request, response);
    return redirectTo(request, response, '/login', {
      params: { reason: validation.reason === 'idle' ? 'idle' : 'expired' },
    });
  }

  response.cookies.set(
    ACTIVITY_COOKIE,
    await createActivityStamp(session.sub),
    sessionCookieOptions(15 * 60),
  );

  if (pathname.startsWith('/admin') || pathname.startsWith('/officer')) {
    response.headers.set('Cache-Control', 'no-store, max-age=0');
  }

  return guard(request, response, auth);
}

async function handleSupabase(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (!isSupabaseConfigured()) {
    const empty = NextResponse.next({ request });
    return pathname === '/'
      ? redirectTo(request, empty, '/login')
      : applySecurityHeaders(empty);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const auth: ResolvedAuth = { role: null, status: null };
  if (user) {
    auth.userId = user.id;
    auth.email = user.email ?? undefined;
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, status')
      .eq('id', user.id)
      .maybeSingle();

    if (profile) {
      auth.role = isRole(profile.role)
        ? profile.role
        : roleFromMetadata(user.app_metadata, user.user_metadata);
      auth.status = isAccountStatus(profile.status) ? profile.status : 'pending';
    }
  }

  if (!isProtected(pathname)) {
    return guard(request, response, auth);
  }

  if (!user) {
    return redirectTo(request, response, '/login', { next: pathname + request.nextUrl.search });
  }

  if (!auth.role) {
    response = NextResponse.next({ request });
    clearAuthCookies(request, response);
    return redirectTo(request, response, '/login', { params: { error: 'no-role' } });
  }

  const validation = await validateSession(
    request.cookies.get(SESSION_COOKIE)?.value,
    request.cookies.get(ACTIVITY_COOKIE)?.value,
    user.id,
  );

  if (!validation.ok) {
    response = NextResponse.next({ request });
    clearAuthCookies(request, response);
    await logSessionExpired(user.email ?? undefined, user.id);
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Cookies were already cleared above.
    }
    return redirectTo(request, response, '/login', {
      params: { reason: validation.reason === 'idle' ? 'idle' : 'expired' },
    });
  }

  if (auth.status !== 'active') {
    response = NextResponse.next({ request });
    clearAuthCookies(request, response);
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Cookies were already cleared above.
    }
    if (auth.status === 'pending') {
      return redirectTo(request, response, '/pending-approval', {
        params: { reason: 'pending' },
      });
    }
    return redirectTo(request, response, '/login', {
      params: { error: auth.status === 'blocked' ? 'blocked' : 'inactive' },
    });
  }

  response.cookies.set(
    ACTIVITY_COOKIE,
    await createActivityStamp(user.id),
    sessionCookieOptions(15 * 60),
  );

  if (pathname.startsWith('/admin') || pathname.startsWith('/officer')) {
    response.headers.set('Cache-Control', 'no-store, max-age=0');
  }

  return guard(request, response, auth);
}

export async function middleware(request: NextRequest) {
  return isDemoMode() ? handleDemo(request) : handleSupabase(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|manifest.json|site.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)',
  ],
};
