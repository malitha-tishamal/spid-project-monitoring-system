import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { avatarPublicUrl } from '@/lib/supabase/storage';
import { findProfileById } from '@/lib/demo/store';
import { DEMO_COOKIE, isDemoMode, isSupabaseConfigured } from './config';
import { verifyDemoSession } from './demo-token';
import { roleFromMetadata, ROLE_LABEL, type Role } from './roles';
import type { SessionUser } from './types';

export type { SessionUser };

function displayName(metadata: unknown, email: string): string {
  if (metadata && typeof metadata === 'object') {
    const record = metadata as Record<string, unknown>;
    const candidates = [record.full_name, record.name, record.display_name];
    for (const candidate of candidates) {
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
  }
  return email.split('@')[0] || 'Portal User';
}

function metadataDistrict(metadata: unknown): string {
  if (metadata && typeof metadata === 'object') {
    const value = (metadata as Record<string, unknown>).district;
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function designation(role: Role, district: string): string {
  return district ? `${ROLE_LABEL[role]} — ${district}` : ROLE_LABEL[role];
}

export async function hasAuthSession(): Promise<boolean> {
  if (isDemoMode()) {
    const token = (await cookies()).get(DEMO_COOKIE)?.value;
    return token ? Boolean(await verifyDemoSession(token)) : false;
  }

  if (!isSupabaseConfigured()) return false;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return Boolean(user);
}

/**
 * Defence in depth for every server layout and action: the account must still
 * exist and be active, not merely hold a valid auth cookie.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (isDemoMode()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(DEMO_COOKIE)?.value;
    if (!token) return null;

    const session = await verifyDemoSession(token);
    if (!session) return null;

    const profile = findProfileById(session.sub);
    if (!profile || profile.status !== 'active' || profile.deletedAt) return null;

    return {
      id: session.sub,
      email: session.email,
      fullName: profile.fullName,
      role: profile.role,
      district: profile.district,
      designation: profile.designation,
      phone: profile.phone,
      updatedAt: profile.updatedAt,
      auth: 'demo',
    };
  }

  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  let { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, status, full_name, designation, district, phone, updated_at')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError?.message?.includes('does not exist')) {
    // Column missing (migration pending): retry without updated_at.
    const retry = await supabase
      .from('profiles')
      .select('role, status, full_name, designation, district, phone')
      .eq('id', user.id)
      .maybeSingle();
    profile = retry.data as typeof profile;
  }

  if (!profile || profile.status !== 'active') return null;

  const role = roleFromMetadata({ role: profile.role }, user.app_metadata, user.user_metadata);
  if (!role) return null;

  const email = user.email ?? '';
  const district = profile.district?.trim() || metadataDistrict(user.user_metadata);
  const avatarPath =
    user.user_metadata && typeof (user.user_metadata as Record<string, unknown>).avatar_path === 'string'
      ? ((user.user_metadata as Record<string, unknown>).avatar_path as string)
      : null;

  return {
    id: user.id,
    email,
    fullName: profile.full_name?.trim() || displayName(user.user_metadata, email),
    role,
    district: role === 'provincial_director' ? '' : district,
    designation: profile.designation?.trim() || designation(role, district),
    phone: typeof profile.phone === 'string' ? profile.phone : '',
    avatarPath,
    avatarUrl: avatarPublicUrl(avatarPath),
    updatedAt:
      typeof (profile as { updated_at?: unknown }).updated_at === 'string'
        ? ((profile as { updated_at: string }).updated_at)
        : null,
    auth: 'supabase',
  };
}
