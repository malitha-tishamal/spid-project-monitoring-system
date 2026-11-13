import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/auth/config';
import { ROLE_HOME, roleFromMetadata } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const requested = searchParams.get('next') ?? '/';
  const next =
    requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';

  if (code && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.exchangeCodeForSession(code);

      if (!error && user) {
        const role = roleFromMetadata(user.app_metadata, user.user_metadata);
        const destination =
          next !== '/' ? next : role ? ROLE_HOME[role] : '/login?error=no-role';
        return NextResponse.redirect(new URL(destination, origin));
      }
    } catch {
      // Fall through to the sign-in error state.
    }
  }

  return NextResponse.redirect(new URL('/login?error=link', origin));
}
