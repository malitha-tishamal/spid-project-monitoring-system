import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  DEMO_COOKIE,
  isDemoMode,
  isSupabaseConfigured,
  REMEMBER_COOKIE,
  REMEMBER_MAX_AGE,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '@/lib/auth/config';
import { verifyDemoSession } from '@/lib/auth/demo-token';
import { ROLE_HOME, roleFromMetadata, type Role } from '@/lib/auth/roles';

const AUTH_ENTRY = new Set(['/login', '/forgot-password']);

function redirectTo(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
  next?: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  if (next) url.searchParams.set('next', next);

  const redirected = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirected.cookies.set(cookie));
  return redirected;
}

function protect(request: NextRequest, response: NextResponse, role: Role | null) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/') {
    return redirectTo(request, response, role ? ROLE_HOME[role] : '/login');
  }

  if (AUTH_ENTRY.has(pathname) && role) {
    return redirectTo(request, response, ROLE_HOME[role]);
  }

  if (pathname.startsWith('/admin') && role !== 'admin') {
    return role
      ? redirectTo(request, response, ROLE_HOME[role])
      : redirectTo(request, response, '/login', pathname + search);
  }

  if (pathname.startsWith('/officer') && role !== 'technical_officer') {
    return role
      ? redirectTo(request, response, ROLE_HOME[role])
      : redirectTo(request, response, '/login', pathname + search);
  }

  return response;
}

async function handleDemo(request: NextRequest) {
  const token = request.cookies.get(DEMO_COOKIE)?.value;
  const session = token ? await verifyDemoSession(token) : null;
  return protect(request, NextResponse.next(), session?.role ?? null);
}

async function handleSupabase(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return protect(request, NextResponse.next(), null);
  }

  let response = NextResponse.next({ request });
  const remember = request.cookies.get(REMEMBER_COOKIE)?.value === '1';

  const supabase = createServerClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    cookieOptions: remember ? { maxAge: REMEMBER_MAX_AGE } : undefined,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(
            name,
            value,
            remember ? { ...options, maxAge: REMEMBER_MAX_AGE } : options,
          );
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const role = user
    ? roleFromMetadata(user.app_metadata, user.user_metadata)
    : null;

  return protect(request, response, role);
}

export async function middleware(request: NextRequest) {
  if (isDemoMode()) return handleDemo(request);
  return handleSupabase(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
