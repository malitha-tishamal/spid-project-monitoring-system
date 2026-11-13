'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ATTEMPTS_WARNING_THRESHOLD,
  DEMO_COOKIE,
  getSiteUrl,
  isDemoMode,
  isServiceRoleConfigured,
  isSupabaseConfigured,
  MAX_FAILED_ATTEMPTS,
} from '@/lib/auth/config';
import { recordAuthEvent, requestMeta } from '@/lib/auth/audit';
import { createDemoSession } from '@/lib/auth/demo-token';
import {
  approveProfile,
  changeProfileRole,
  deactivateProfile,
  findProfileByEmail,
  findProfileById,
  markLogin,
  reactivateProfile,
  registerFailedLogin,
  registerProfile,
  rejectProfile,
} from '@/lib/demo/store';
import { messages } from '@/lib/messages';
import {
  ACTIVITY_COOKIE,
  createActivityStamp,
  createSessionStamp,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { countActiveAdmins, getPortalProfileByEmail, getPortalProfileById } from '@/lib/users';
import {
  forgotPasswordSchema,
  loginSchema,
  reauthSchema,
  registerSchema,
  resetPasswordSchema,
  roleChangeSchema,
  type ForgotPasswordValues,
  type LoginValues,
  type ReauthValues,
  type RegisterValues,
  type ResetPasswordValues,
} from '@/lib/validation/auth';
import { ADMIN_ROLES, isAdminRole, ROLE_HOME, ROLE_LABEL, type Role } from './roles';
import type { AccountStatus } from './status';

export type AuthActionResult = { error?: string; ok?: true; redirectTo?: string; name?: string };

const CONFIG_ERROR = 'Authentication service is not configured. Contact the ICT Unit.';

function resolveTarget(role: Role, next?: string): string {
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    if (next.startsWith('/admin/') && !isAdminRole(role)) return ROLE_HOME[role];
    if (next.startsWith('/officer/') && role !== 'technical_officer') return ROLE_HOME[role];
    if (!next.startsWith('/login') && !next.startsWith('/register')) return next;
  }
  return ROLE_HOME[role];
}

async function startSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, await createSessionStamp(userId), sessionCookieOptions(3600));
  cookieStore.set(
    ACTIVITY_COOKIE,
    await createActivityStamp(userId),
    sessionCookieOptions(15 * 60),
  );
}

async function clearClientCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_COOKIE);
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(ACTIVITY_COOKIE);
}

function statusFailure(status: AccountStatus): { error?: string; redirectTo?: string } | null {
  if (status === 'pending') return { redirectTo: '/pending-approval?reason=pending' };
  if (status === 'blocked') return { error: messages.accountBlockedAfterAttempts };
  if (status === 'rejected' || status === 'deactivated') {
    return { error: messages.accountInactive };
  }
  return null;
}

async function demoSignIn(values: LoginValues): Promise<AuthActionResult> {
  const { email, password, next } = values;
  const { ip, userAgent } = await requestMeta();
  const profile = findProfileByEmail(email);

  if (profile?.status === 'blocked') {
    return { error: messages.accountBlockedAfterAttempts };
  }

  if (!profile || profile.password !== password) {
    if (!profile) {
      await recordAuthEvent('login_failed', { email, ip, userAgent });
      return { error: messages.invalidCredentials };
    }

    const result = registerFailedLogin(email);
    await recordAuthEvent('login_failed', {
      userId: profile.id,
      email,
      ip,
      userAgent,
    });
    if (result.blocked) {
      await recordAuthEvent('account_blocked', {
        userId: profile.id,
        email,
        ip,
        userAgent,
      });
      return { error: messages.accountBlockedAfterAttempts };
    }
    if (result.attempts >= ATTEMPTS_WARNING_THRESHOLD) {
      return { error: messages.attemptsRemaining(MAX_FAILED_ATTEMPTS - result.attempts) };
    }
    return { error: messages.invalidCredentials };
  }

  const failure = statusFailure(profile.status);
  if (failure) return failure;

  markLogin(profile);
  await recordAuthEvent('login_success', { userId: profile.id, email, ip, userAgent });

  const cookieStore = await cookies();
  const token = await createDemoSession({
    sub: profile.id,
    email: profile.email,
    name: profile.fullName,
    role: profile.role,
    district: profile.district,
    designation: profile.designation,
  });
  cookieStore.set(DEMO_COOKIE, token, sessionCookieOptions(60 * 60));
  await startSession(profile.id);

  return { redirectTo: resolveTarget(profile.role, next), name: profile.fullName };
}

export async function signIn(values: LoginValues): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Enter valid credentials.' };
  }

  if (isDemoMode()) return demoSignIn(parsed.data);

  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    if (isSupabaseConfigured() && !isServiceRoleConfigured()) {
      console.warn(
        '[spid] SUPABASE_SERVICE_ROLE_KEY is missing. Sign-in, lockout counters, approvals and the audit log need the project secret key.',
      );
    }
    return { error: CONFIG_ERROR };
  }

  const { email, password, next } = parsed.data;
  const { ip, userAgent } = await requestMeta();
  const profile = await getPortalProfileByEmail(email);

  if (profile?.status === 'blocked') {
    await recordAuthEvent('login_failed', {
      userId: profile.id,
      email,
      ip,
      userAgent,
    });
    return { error: messages.accountBlockedAfterAttempts };
  }

  const supabase = await createClient({ maxAge: 60 * 60 });

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      if (!profile) {
        await recordAuthEvent('login_failed', { email, ip, userAgent });
        return { error: messages.invalidCredentials };
      }

      const admin = createAdminClient();
      const { data: rpc } = admin
        ? await admin.rpc('register_failed_login', { p_email: email })
        : { data: null };
      const row = Array.isArray(rpc) ? rpc[0] : rpc;
      const attempts = Number(row?.failed_attempts ?? 0);
      const blocked = Boolean(row?.blocked);

      await recordAuthEvent('login_failed', {
        userId: profile.id,
        email,
        ip,
        userAgent,
      });

      if (blocked) {
        await recordAuthEvent('account_blocked', {
          userId: profile.id,
          email,
          ip,
          userAgent,
        });
        return { error: messages.accountBlockedAfterAttempts };
      }
      if (attempts >= ATTEMPTS_WARNING_THRESHOLD) {
        return { error: messages.attemptsRemaining(MAX_FAILED_ATTEMPTS - attempts) };
      }
      return { error: messages.invalidCredentials };
    }

    const failure = profile ? statusFailure(profile.status) : null;
    if (!profile || failure) {
      await supabase.auth.signOut();
      await clearClientCookies();
      if (failure) return failure;
      return { error: messages.accountNoRole };
    }

    const admin = createAdminClient();
    if (admin) await admin.rpc('reset_failed_login', { p_user_id: profile.id });

    await recordAuthEvent('login_success', {
      userId: profile.id,
      email,
      ip,
      userAgent,
    });
    await startSession(profile.id);

    return { redirectTo: resolveTarget(profile.role, next), name: profile.fullName };
  } catch {
    return { error: messages.networkError };
  }
}

export async function requestPasswordReset(
  values: ForgotPasswordValues,
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Enter a valid email.' };
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('password_reset_requested', {
    email: parsed.data.email,
    ip,
    userAgent,
  });

  if (isDemoMode() || !isSupabaseConfigured()) return { ok: true };

  const headerStore = await headers();
  const origin = getSiteUrl(headerStore.get('origin'));

  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });
  } catch {
    // Swallow transport errors to keep the response enumeration-safe.
  }

  return { ok: true };
}

export async function registerAccount(values: RegisterValues): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? messages.validationFailed };
  }

  const { fullName, role, district, phone, email, password } = parsed.data;

  if (isDemoMode()) {
    if (findProfileByEmail(email)) return { error: messages.registeredExists };
    registerProfile({ fullName, email, password, phone, role, district });
    return { ok: true };
  }

  if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };

  const headerStore = await headers();
  const origin = getSiteUrl(headerStore.get('origin'));
  const supabase = await createClient();

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone,
          role,
          district: role === 'provincial_director' ? '' : (district ?? ''),
          designation:
            role === 'provincial_director'
              ? ROLE_LABEL[role]
              : `${ROLE_LABEL[role]} — ${district ?? ''}`,
        },
        emailRedirectTo: `${origin}/auth/callback?next=/pending-approval`,
      },
    });

    if (error) {
      return { error: messages.registeredExists };
    }

    // Pending accounts must never hold a usable session.
    if (data.session) await supabase.auth.signOut();
    await clearClientCookies();

    return { ok: true };
  } catch {
    return { error: messages.networkError };
  }
}

export async function updatePassword(
  values: ResetPasswordValues,
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the new password.' };
  }

  if (isDemoMode()) {
    return {
      error:
        'Password changes require Supabase Auth. This deployment is running in local demo mode.',
    };
  }

  if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: messages.resetInvalid };
  }

  let failed = false;
  try {
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    failed = Boolean(error);
  } catch {
    failed = true;
  }

  if (failed) {
    return { error: 'Unable to update the password. Request a new reset link.' };
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('password_changed', {
    userId: user.id,
    email: user.email ?? '',
    ip,
    userAgent,
  });

  await supabase.auth.signOut();
  await clearClientCookies();

  return { redirectTo: '/login?success=password-updated' };
}

export async function reauthenticate(values: ReauthValues): Promise<AuthActionResult> {
  const parsed = reauthSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Enter your password.' };
  }

  if (isDemoMode()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(DEMO_COOKIE)?.value;
    if (!token) return { error: messages.sessionExpired };

    const { verifyDemoSession } = await import('./demo-token');
    const session = await verifyDemoSession(token);
    const profile = session ? findProfileById(session.sub) : undefined;
    if (!session || !profile || profile.status !== 'active') {
      return { error: messages.sessionExpired };
    }
    if (profile.password !== parsed.data.password) {
      return { error: 'Incorrect password. Your session was not extended.' };
    }

    await startSession(profile.id);
    return { ok: true };
  }

  if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: messages.sessionExpired };

  const { error } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.password,
  });
  if (error) {
    return { error: 'Incorrect password. Your session was not extended.' };
  }

  await startSession(user.id);
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const { ip, userAgent } = await requestMeta();
  const supabase = isDemoMode() || !isSupabaseConfigured() ? null : await createClient();

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.email) {
      await recordAuthEvent('logout', {
        userId: user.id,
        email: user.email,
        ip,
        userAgent,
      });
    }
    try {
      await supabase.auth.signOut();
    } catch {
      // Cookies are cleared below regardless.
    }
  }

  await clearClientCookies();
  redirect('/login?reason=signed-out');
}

export async function signOutEverywhere(): Promise<void> {
  const { ip, userAgent } = await requestMeta();
  const supabase = isDemoMode() || !isSupabaseConfigured() ? null : await createClient();

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.email) {
      await recordAuthEvent('logout', {
        userId: user.id,
        email: user.email,
        ip,
        userAgent,
      });
    }
    try {
      await supabase.auth.signOut({ scope: 'global' });
    } catch {
      // Cookies are cleared below regardless.
    }
  }

  await clearClientCookies();
  redirect('/login?reason=signed-out');
}

export async function expireSession(reason: 'expired' | 'idle'): Promise<void> {
  await clearClientCookies();
  if (!isDemoMode() && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Best effort; the redirect still happens.
    }
  }
  redirect(`/login?reason=${reason}`);
}

// ---------------------------------------------------------------------------
// Admin account actions
// ---------------------------------------------------------------------------

export type AdminActionResult = { error?: string; ok?: true };

async function requireAdmin(): Promise<{ id: string; email: string } | null> {
  const { getSessionUser } = await import('./session');
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) return null;
  return { id: user.id, email: user.email };
}

export async function approveUser(input: {
  userId: string;
  role: Role;
  district?: string;
}): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  const district = input.role === 'provincial_director' ? '' : (input.district ?? '').trim();
  const parsed = roleChangeSchema.safeParse({ ...input, district: district || undefined });
  if (!parsed.success || (input.role !== 'provincial_director' && !district)) {
    return { error: messages.validationFailed };
  }

  if (isDemoMode()) {
    if (!findProfileById(input.userId)) return { error: messages.actionFailed };
    approveProfile(input.userId, {
      adminId: admin.id,
      role: input.role,
      district,
    });
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    if (input.userId === admin.id && !isAdminRole(input.role)) {
      return { error: 'You cannot change your own role.' };
    }

    const { data: existing } = await service
      .from('profiles')
      .select('role, status')
      .eq('id', input.userId)
      .maybeSingle();

    if (
      existing &&
      isAdminRole(existing.role as Role) &&
      existing.status === 'active' &&
      !isAdminRole(input.role)
    ) {
      const { count } = await service
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', [...ADMIN_ROLES])
        .eq('status', 'active');
      if ((count ?? 0) <= 1) {
        return { error: 'The last active administrator cannot be demoted.' };
      }
    }

    const { error } = await service
      .from('profiles')
      .update({
        role: input.role,
        district: district || null,
        designation: district
          ? `${ROLE_LABEL[input.role]} — ${district}`
          : ROLE_LABEL[input.role],
        status: 'active',
        failed_attempts: 0,
        last_failed_at: null,
        blocked_at: null,
        blocked_reason: null,
        approved_by: admin.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', input.userId);
    if (error) return { error: messages.actionFailed };

    await service.auth.admin.updateUserById(input.userId, {
      app_metadata: { role: input.role },
      user_metadata: { district: district || '' },
    });
  }

  const { ip, userAgent } = await requestMeta();
  const profile = isDemoMode()
    ? findProfileById(input.userId)
    : await getPortalProfileById(input.userId);
  await recordAuthEvent('account_approved', {
    userId: input.userId,
    email: profile?.email ?? admin.email,
    ip,
    userAgent,
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}

export async function rejectUser(input: {
  userId: string;
  reason?: string;
}): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };
  if (input.userId === admin.id) return { error: 'You cannot reject your own account.' };

  const profile = isDemoMode()
    ? findProfileById(input.userId)
    : await getPortalProfileById(input.userId);

  if (isDemoMode()) {
    if (!profile) return { error: messages.actionFailed };
    rejectProfile(input.userId, admin.id);
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };
    const { error } = await service
      .from('profiles')
      .update({ status: 'rejected', approved_by: admin.id, approved_at: new Date().toISOString() })
      .eq('id', input.userId);
    if (error) return { error: messages.actionFailed };
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_rejected', {
    userId: input.userId,
    email: profile?.email ?? admin.email,
    ip,
    userAgent,
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}

export async function unblockUser(userId: string): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  if (isDemoMode()) {
    if (!findProfileById(userId)) return { error: messages.actionFailed };
    approveProfile(userId, { adminId: admin.id });
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };
    const { error } = await service
      .from('profiles')
      .update({
        status: 'active',
        failed_attempts: 0,
        last_failed_at: null,
        blocked_at: null,
        blocked_reason: null,
        approved_by: admin.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (error) return { error: messages.actionFailed };
  }

  const profile = isDemoMode()
    ? findProfileById(userId)
    : await getPortalProfileById(userId);
  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_unblocked', {
    userId,
    email: profile?.email ?? admin.email,
    ip,
    userAgent,
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}

export async function reactivateUser(userId: string): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  if (isDemoMode()) {
    if (!findProfileById(userId)) return { error: messages.actionFailed };
    reactivateProfile(userId, admin.id);
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };
    const { error } = await service
      .from('profiles')
      .update({
        status: 'active',
        failed_attempts: 0,
        approved_by: admin.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (error) return { error: messages.actionFailed };
  }

  const profile = isDemoMode()
    ? findProfileById(userId)
    : await getPortalProfileById(userId);
  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_approved', {
    userId,
    email: profile?.email ?? admin.email,
    ip,
    userAgent,
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}

export async function deactivateUser(userId: string): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  if (isDemoMode()) {
    if (!findProfileById(userId)) return { error: messages.actionFailed };
    deactivateProfile(userId);
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    const { data: existing } = await service
      .from('profiles')
      .select('role, status')
      .eq('id', userId)
      .maybeSingle();
    if (existing && isAdminRole(existing.role as Role) && existing.status === 'active') {
      const { count } = await service
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', [...ADMIN_ROLES])
        .eq('status', 'active');
      if ((count ?? 0) <= 1) {
        return { error: 'The last active administrator cannot be deactivated.' };
      }
    }

    const { error } = await service
      .from('profiles')
      .update({ status: 'deactivated' })
      .eq('id', userId);
    if (error) return { error: messages.actionFailed };
  }

  const profile = isDemoMode()
    ? findProfileById(userId)
    : await getPortalProfileById(userId);
  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('logout', {
    userId,
    email: profile?.email ?? admin.email,
    ip,
    userAgent,
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}

export async function changeUserRole(input: {
  userId: string;
  role: Role;
  district?: string;
}): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };
  if (input.userId === admin.id) return { error: 'You cannot change your own role.' };

  const district = input.role === 'provincial_director' ? '' : (input.district ?? '').trim();
  const parsed = roleChangeSchema.safeParse({ ...input, district: district || undefined });
  if (!parsed.success) return { error: messages.validationFailed };
  if (input.role !== 'provincial_director' && !district) {
    return { error: messages.validationFailed };
  }

  const profile = isDemoMode()
    ? findProfileById(input.userId)
    : await getPortalProfileById(input.userId);
  if (!profile) return { error: messages.actionFailed };

  if (isDemoMode()) {
    if (isAdminRole(profile.role) && !isAdminRole(input.role)) {
      if ((await countActiveAdmins()) <= 1) {
        return { error: 'The last active administrator cannot be demoted.' };
      }
    }
    changeProfileRole(input.userId, input.role, district);
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    if (isAdminRole(profile.role) && !isAdminRole(input.role)) {
      const { count } = await service
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', [...ADMIN_ROLES])
        .eq('status', 'active');
      if ((count ?? 0) <= 1) {
        return { error: 'The last active administrator cannot be demoted.' };
      }
    }

    const { error } = await service
      .from('profiles')
      .update({
        role: input.role,
        district: district || null,
        designation: district
          ? `${ROLE_LABEL[input.role]} — ${district}`
          : ROLE_LABEL[input.role],
      })
      .eq('id', input.userId);
    if (error) return { error: messages.actionFailed };
    await service.auth.admin.updateUserById(input.userId, {
      app_metadata: { role: input.role },
      user_metadata: { district: district || '' },
    });
  }

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function sendUserPasswordReset(userId: string): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  const profile = isDemoMode()
    ? findProfileById(userId)
    : await getPortalProfileById(userId);
  if (!profile) return { error: messages.actionFailed };

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('password_reset_requested', {
    userId: profile.id,
    email: profile.email,
    ip,
    userAgent,
  });

  if (isDemoMode()) return { ok: true };

  if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };
  const headerStore = await headers();
  const origin = getSiteUrl(headerStore.get('origin'));
  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(profile.email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });
  } catch {
    return { error: messages.actionFailed };
  }
  return { ok: true };
}
