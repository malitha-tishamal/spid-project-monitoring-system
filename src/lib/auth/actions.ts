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
import { getSessionUser } from '@/lib/auth/session';
import { avatarPublicUrl, AVATAR_BUCKET, AVATAR_MAX_BYTES, AVATAR_MIME_EXTENSIONS, isAvatarPath } from '@/lib/supabase/storage';
import {
  approveProfile,
  changeProfileRole,
  deactivateProfile,
  deleteProfile,
  findProfileByEmail,
  findProfileById,
  markLogin,
  reactivateProfile,
  listProfiles,
  registerFailedLogin,
  registerProfile,
  rejectProfile,
  touchProfile,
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
  accountEditSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  managedProfileSchema,
  ownProfileSchema,
  provisionSchema,
  reauthSchema,
  registerSchema,
  resetPasswordSchema,
  roleChangeSchema,
  type AccountEditValues,
  type ChangePasswordValues,
  type ForgotPasswordValues,
  type LoginValues,
  type ManagedProfileValues,
  type OwnProfileValues,
  type ProvisionValues,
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
  console.log('[spid-debug] signIn profile:', profile ? `${profile.email} ${profile.status}` : 'null');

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
      await recordAuthEvent('login_failed', {
        userId: data.user.id,
        email,
        ip,
        userAgent,
        details: 'missing_profile_or_role',
      });
      return { error: messages.accountNoRole };
    }

    const admin = createAdminClient();
    if (admin) {
      await admin.rpc('reset_failed_login', { p_user_id: profile.id });
      if (data.user.email_confirmed_at) {
        await admin
          .from('profiles')
          .update({ email_verified_at: new Date().toISOString() })
          .eq('id', profile.id)
          .is('email_verified_at', null);
      }
    }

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

  try {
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

      // Re-issue the signed demo token, otherwise the original one-hour cookie
      // still expires and the extension has no effect.
      const minted = await createDemoSession({
        sub: profile.id,
        email: profile.email,
        name: profile.fullName,
        role: profile.role,
        district: profile.district,
        designation: profile.designation,
      });
      cookieStore.set(DEMO_COOKIE, minted, sessionCookieOptions(60 * 60));
      await startSession(profile.id);
      return { ok: true };
    }

    if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };

    const supabase = await createClient({ maxAge: 60 * 60 });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return { error: messages.sessionExpired };

    const { error } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.password,
    });
    if (error) {
      const invalidPassword =
        error.code === 'invalid_credentials' ||
        error.code === 'invalid_grant' ||
        /invalid login credentials/i.test(error.message);
      return {
        error: invalidPassword
          ? 'Incorrect password. Your session was not extended.'
          : 'Could not verify your password right now. Please sign in again.',
      };
    }

    await startSession(user.id);
    return { ok: true };
  } catch {
    return { error: messages.networkError };
  }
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
  if (userId === admin.id) return { error: 'You cannot deactivate your own account.' };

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

/**
 * Governance provisions a verified account directly — the new official skips
 * the pending queue. Permissions: only the Provincial Director can provision
 * Provincial Directors and Technical Officers; Administrators can provision
 * district Administrators for their own district only.
 */
export async function provisionAccount(values: ProvisionValues): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  const parsed = provisionSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? messages.validationFailed };
  }

  const { fullName, role, phone, email } = parsed.data;
  const password = parsed.data.password || '';
  const district =
    role === 'provincial_director' ? '' : (parsed.data.district ?? '').trim();

  const self = await getSessionUser();
  if (!self) return { error: messages.actionFailed };

  if (self.role === 'admin') {
    if (role !== 'admin') return { error: 'District Administrators can only add Administrators.' };
    if (district !== self.district) {
      return { error: 'You can only add Administrators for your own district.' };
    }
  }

  if (await getPortalProfileByEmail(email)) {
    return { error: 'This email is already registered.' };
  }

  const designation = district
    ? `${ROLE_LABEL[role]} — ${district}`
    : ROLE_LABEL[role];

  if (isDemoMode()) {
    const profile = registerProfile({
      fullName,
      email,
      password: password || `Demo-${Date.now().toString(36)}!`,
      phone,
      role,
      district,
    });
    approveProfile(profile.id, { adminId: admin.id, role, district });
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    if (password) {
      const { data, error } = await service.auth.admin.createUser({
        email: email.toLowerCase(),
        password,
        email_confirm: true,
        app_metadata: { role },
        user_metadata: { full_name: fullName, phone, designation, role, district },
      });
      if (error || !data.user) {
        return { error: 'Unable to create the account. The email may already be registered.' };
      }

      const { error: profileError } = await service.from('profiles').upsert({
        id: data.user.id,
        email: email.toLowerCase(),
        full_name: fullName,
        phone,
        designation,
        district: district || null,
        role,
        status: 'active',
        failed_attempts: 0,
        last_failed_at: null,
        blocked_at: null,
        blocked_reason: null,
        approved_by: admin.id,
        approved_at: new Date().toISOString(),
      });
      if (profileError) {
        await service.auth.admin.deleteUser(data.user.id);
        return { error: messages.actionFailed };
      }
    } else {
      // No password supplied: send an invitation email instead of showing one.
      const headerStore = await headers();
      const origin = getSiteUrl(headerStore.get('origin'));
      const { data, error } = await service.auth.admin.inviteUserByEmail(
        email.toLowerCase(),
        {
          data: { full_name: fullName, phone, designation, role, district },
          redirectTo: `${origin}/auth/callback?next=/pending-approval`,
        },
      );
      if (error || !data.user) {
        return { error: 'Unable to invite this email. It may already be registered.' };
      }

      const { error: profileError } = await service.from('profiles').upsert({
        id: data.user.id,
        email: email.toLowerCase(),
        full_name: fullName,
        phone,
        designation,
        district: district || null,
        role,
        status: 'active',
        failed_attempts: 0,
        last_failed_at: null,
        blocked_at: null,
        blocked_reason: null,
        approved_by: admin.id,
        approved_at: new Date().toISOString(),
      });
      if (profileError) {
        await service.auth.admin.deleteUser(data.user.id);
        return { error: messages.actionFailed };
      }
    }
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_approved', { email: email.toLowerCase(), ip, userAgent });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  return { ok: true };
}

/** The Provincial Director edits an Administrator or Technical Officer profile. */
export async function updateManagedProfile(values: ManagedProfileValues): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: messages.actionFailed };

  const parsed = managedProfileSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? messages.validationFailed };
  }

  const self = await getSessionUser();
  if (!self || self.role !== 'provincial_director') {
    return { error: 'Only the Provincial Director can edit staff profiles.' };
  }

  const target = await getPortalProfileById(parsed.data.userId);
  if (!target) return { error: messages.actionFailed };
  if (target.id === self.id || target.role === 'provincial_director') {
    return { error: 'Provincial Director accounts cannot be edited here.' };
  }

  const district = parsed.data.district;
  const designation =
    parsed.data.designation?.trim() ||
    (district ? `${ROLE_LABEL[target.role]} — ${district}` : ROLE_LABEL[target.role]);

  if (isDemoMode()) {
    const profile = findProfileById(target.id);
    if (!profile) return { error: messages.actionFailed };
    profile.fullName = parsed.data.fullName;
    profile.phone = parsed.data.phone;
    profile.district = district;
    profile.designation = designation;
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    const { error } = await service
      .from('profiles')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        district,
        designation,
      })
      .eq('id', target.id);
    if (error) return { error: messages.actionFailed };

    await service.auth.admin.updateUserById(target.id, {
      user_metadata: { full_name: parsed.data.fullName, phone: parsed.data.phone, district },
    });
  }

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  return { ok: true };
}

/** A signed-in official updates their own staff details. */
export async function updateOwnProfile(
  values: OwnProfileValues,
): Promise<AdminActionResult & { updatedAt?: string | null }> {
  const user = await getSessionUser();
  if (!user) return { error: messages.sessionExpired };

  const parsed = ownProfileSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? messages.validationFailed };
  }

  const district =
    user.role === 'provincial_director'
      ? ''
      : (parsed.data.district ?? user.district).trim();
  const designation = district
    ? `${ROLE_LABEL[user.role]} — ${district}`
    : ROLE_LABEL[user.role];

  if (isDemoMode()) {
    const profile = findProfileById(user.id);
    if (!profile) return { error: messages.actionFailed };
    profile.fullName = parsed.data.fullName;
    profile.phone = parsed.data.phone;
    profile.district = district;
    profile.designation = designation;
    touchProfile(profile);
  } else {
    if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    const { error } = await service
      .from('profiles')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        district: district || null,
        designation,
      })
      .eq('id', user.id);
    if (error) return { error: messages.actionFailed };

    await service.auth.admin.updateUserById(user.id, {
      user_metadata: { full_name: parsed.data.fullName, phone: parsed.data.phone, district },
    });
  }

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/profile');
  revalidatePath('/officer/profile');
  revalidatePath('/admin/dashboard');
  revalidatePath('/officer/dashboard');
  return { ok: true, updatedAt: await touchOwnUpdatedAt(user.id) };
}

/** Change the signed-in official's password after verifying the current one. */
export async function changeOwnPassword(
  values: ChangePasswordValues,
): Promise<AuthActionResult & { updatedAt?: string | null }> {
  const user = await getSessionUser();
  if (!user) return { error: messages.sessionExpired };

  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? messages.validationFailed };
  }

  if (isDemoMode()) {
    const profile = findProfileById(user.id);
    if (!profile) return { error: messages.actionFailed };
    if (profile.password !== parsed.data.current) {
      return { error: 'The current password you entered is incorrect.' };
    }
    profile.password = parsed.data.password;
    touchProfile(profile);
  } else {
    if (!isSupabaseConfigured()) return { error: CONFIG_ERROR };
    const supabase = await createClient();
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.current,
    });
    if (verifyError || !supabase) {
      return { error: 'The current password you entered is incorrect.' };
    }
    const { error: updateError } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });
    if (updateError) return { error: messages.actionFailed };
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('password_changed', {
    userId: user.id,
    email: user.email,
    ip,
    userAgent,
  });
  return { ok: true, updatedAt: await touchOwnUpdatedAt(user.id) };
}

/** Upload (or replace) the signed-in official's avatar in the public avatars bucket. */
export async function uploadAvatar(formData: FormData): Promise<
  { error?: string; ok?: true; avatarUrl?: string | null; updatedAt?: string | null }
> {
  const user = await getSessionUser();
  if (!user) return { error: messages.sessionExpired };
  if (isDemoMode()) {
    return { error: 'Avatar uploads require the Supabase Storage deployment.' };
  }
  if (!isServiceRoleConfigured()) return { error: CONFIG_ERROR };

  const file = formData.get('avatar');
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choose an image to upload.' };
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return { error: 'Use an image of 2 MB or smaller.' };
  }
  const extension = AVATAR_MIME_EXTENSIONS[file.type];
  if (!extension) return { error: 'Use a PNG, JPG, WebP or GIF image.' };

  const service = createAdminClient();
  if (!service) return { error: CONFIG_ERROR };

  const path = `${user.id}/${Date.now()}.${extension}`;
  const { error: uploadError } = await service.storage
    .from(AVATAR_BUCKET)
    .upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
  if (uploadError) return { error: 'Upload failed. Try again.' };

  const previous = (await getSessionUser()) ?? user;
  const previousPath = isAvatarPath(previous.avatarPath) ? previous.avatarPath : null;
  const { error: metadataError } = await service.auth.admin.updateUserById(user.id, {
    user_metadata: { avatar_path: path },
  });
  if (metadataError) {
    await service.storage.from(AVATAR_BUCKET).remove([path]);
    return { error: messages.actionFailed };
  }

  if (previousPath && previousPath !== path) {
    await service.storage.from(AVATAR_BUCKET).remove([previousPath]);
  }

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/profile');
  revalidatePath('/officer/profile');
  return {
    ok: true,
    avatarUrl: avatarPublicUrl(path),
    updatedAt: await touchOwnUpdatedAt(user.id),
  };
}

/** Remove the signed-in official's avatar. */
export async function removeAvatar(): Promise<{
  error?: string;
  ok?: true;
  updatedAt?: string | null;
}> {
  const user = await getSessionUser();
  if (!user) return { error: messages.sessionExpired };
  if (isDemoMode()) return { error: 'Avatar uploads require the Supabase Storage deployment.' };
  if (!isServiceRoleConfigured()) return { error: CONFIG_ERROR };

  const path = isAvatarPath(user.avatarPath) ? user.avatarPath : null;
  const service = createAdminClient();
  if (!service) return { error: CONFIG_ERROR };

  if (path) await service.storage.from(AVATAR_BUCKET).remove([path]);
  await service.auth.admin.updateUserById(user.id, {
    user_metadata: { avatar_path: null },
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/profile');
  revalidatePath('/officer/profile');
  return { ok: true, updatedAt: await touchOwnUpdatedAt(user.id) };
}

// ---------------------------------------------------------------------------
// Account management: view / edit / delete with role-based permissions
// ---------------------------------------------------------------------------

type AccountActor = { id: string; role: Role; district: string };

async function requireAccountActor(): Promise<AccountActor | null> {
  const user = await getSessionUser();
  if (!user) return null;
  return { id: user.id, role: user.role, district: user.district };
}

function inActorDistrict(actor: AccountActor, target: { district: string }): boolean {
  return actor.role === 'provincial_director' || target.district === actor.district;
}

/** View: PD sees everyone; admins see their district plus all Provincial Directors; TOs view-only on other TOs. */
function canViewAccount(actor: AccountActor, target: { role: Role; district: string }): boolean {
  if (actor.role === 'provincial_director') return true;
  if (actor.role === 'admin') {
    return target.role === 'provincial_director' || inActorDistrict(actor, target);
  }
  return target.role === 'technical_officer';
}

/** Edit/Delete: PD on everyone; admin on admin+TO within own district; TO never. */
function canModifyAccount(actor: AccountActor, target: { role: Role; district: string }): boolean {
  if (actor.role === 'provincial_director') return true;
  if (actor.role === 'admin') {
    return (
      target.role !== 'provincial_director' &&
      (target.role === 'admin' || target.role === 'technical_officer') &&
      inActorDistrict(actor, target)
    );
  }
  return false;
}

async function countActiveProvincialDirectors(service: ReturnType<typeof createAdminClient>): Promise<number> {
  if (isDemoMode()) {
    return listProfiles().filter(
      (profile) => profile.role === 'provincial_director' && profile.status === 'active' && !profile.deletedAt,
    ).length;
  }
  if (!service) return 0;
  const { count } = await service
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'provincial_director')
    .eq('status', 'active')
    .is('deleted_at', null);
  return count ?? 0;
}

async function touchOwnUpdatedAt(userId: string): Promise<string | null> {
  if (isDemoMode()) {
    const profile = findProfileById(userId);
    if (profile) touchProfile(profile);
    return profile?.updatedAt ?? null;
  }
  const service = createAdminClient();
  if (!service) return null;
  const { data } = await service
    .from('profiles')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('updated_at')
    .maybeSingle();
  return typeof data?.updated_at === 'string' ? data.updated_at : null;
}

export type AccountDetails = {
  profile: {
    id: string;
    fullName: string;
    email: string;
    role: Role;
    status: AccountStatus;
    district: string;
    phone: string;
    designation: string;
    createdAt: string;
    updatedAt: string | null;
    approvedByName: string | null;
    approvedAt: string | null;
    lastLoginAt: string | null;
    failedAttempts: number;
    emailVerified: boolean;
  };
  avatarUrl: string | null;
  permissions: { canEdit: boolean; canDelete: boolean };
};

/** Read-only account details for the View modal. Never returns secrets. */
export async function getAccountDetails(userId: string): Promise<
  { error?: string; details?: AccountDetails }
> {
  const actor = await requireAccountActor();
  if (!actor) return { error: messages.sessionExpired };

  const profile = isDemoMode()
    ? findProfileById(userId)
    : await getPortalProfileById(userId);
  if (!profile || profile.deletedAt) return { error: messages.actionFailed };
  if (!canViewAccount(actor, profile)) return { error: messages.permissionDenied };

  const approver = profile.approvedBy
    ? isDemoMode()
      ? findProfileById(profile.approvedBy)
      : await getPortalProfileById(profile.approvedBy)
    : null;

  let avatarUrl: string | null = null;
  if (!isDemoMode() && isServiceRoleConfigured()) {
    const service = createAdminClient();
    if (service) {
      const { data } = await service.auth.admin.getUserById(userId);
      const meta = data?.user?.user_metadata as Record<string, unknown> | undefined;
      avatarUrl = avatarPublicUrl(meta?.avatar_path);
    }
  }

  const canModify = canModifyAccount(actor, profile);
  return {
    details: {
      profile: {
        id: profile.id,
        fullName: profile.fullName,
        email: profile.email,
        role: profile.role,
        status: profile.status,
        district: profile.district,
        phone: profile.phone,
        designation: profile.designation,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt ?? null,
        approvedByName: approver?.fullName ?? null,
        approvedAt: profile.approvedAt,
        lastLoginAt: profile.lastLoginAt,
        failedAttempts: profile.failedAttempts,
        emailVerified: profile.emailVerified,
      },
      avatarUrl,
      permissions: {
        canEdit: canModify && profile.id !== actor.id,
        canDelete: canModify && profile.id !== actor.id,
      },
    },
  };
}

/** Edit a managed account. Role is only changeable by the Provincial Director. */
export async function updateUserAccount(values: AccountEditValues): Promise<AdminActionResult> {
  const actor = await requireAccountActor();
  if (!actor) return { error: messages.sessionExpired };

  const parsed = accountEditSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? messages.validationFailed };
  }
  const input = parsed.data;

  const target = isDemoMode()
    ? findProfileById(input.userId)
    : await getPortalProfileById(input.userId);
  if (!target || target.deletedAt) return { error: messages.actionFailed };
  if (!canModifyAccount(actor, target)) return { error: messages.permissionDenied };

  const isSelf = target.id === actor.id;
  const wantsRoleChange = input.role !== undefined && input.role !== target.role;
  const wantsStatusChange =
    input.status !== undefined && input.status !== target.status;

  if (isSelf && (wantsRoleChange || wantsStatusChange)) {
    return { error: 'You cannot change your own role or status.' };
  }
  if (wantsRoleChange && actor.role !== 'provincial_director') {
    return { error: 'Only the Provincial Director can change roles.' };
  }

  const newRole = input.role ?? target.role;
  const newDistrict =
    newRole === 'provincial_director' ? '' : (input.district ?? target.district).trim();
  if (newRole !== 'provincial_director' && !newDistrict) {
    return { error: messages.validationFailed };
  }

  const newEmail = input.email.trim().toLowerCase();
  if (newEmail !== target.email.toLowerCase()) {
    const existing = await getPortalProfileByEmail(newEmail);
    if (existing && existing.id !== target.id) {
      return { error: 'This email already belongs to another account.' };
    }
  }

  const newStatus = input.status;
  const designation =
    input.designation?.trim() ||
    (newDistrict ? `${ROLE_LABEL[newRole]} — ${newDistrict}` : ROLE_LABEL[newRole]);

  const changes: Record<string, unknown> = {};
  if (target.fullName !== input.fullName) changes.full_name = input.fullName;
  if (target.email.toLowerCase() !== newEmail) changes.email = newEmail;
  if ((target.phone ?? '') !== input.phone) changes.phone = input.phone;
  if ((target.district ?? '') !== newDistrict) changes.district = newDistrict || null;
  if (target.designation !== designation) changes.designation = designation;
  if (target.role !== newRole) changes.role = newRole;
  if (newStatus && target.status !== newStatus) {
    changes.status = newStatus;
    if (newStatus === 'blocked') {
      changes.blocked_at = new Date().toISOString();
      changes.blocked_reason = 'Blocked by administrator';
    } else {
      changes.failed_attempts = 0;
      changes.last_failed_at = null;
      changes.blocked_at = null;
      changes.blocked_reason = null;
    }
  }
  if (Object.keys(changes).length === 0) return { ok: true };

  // Last active Provincial Director cannot lose that status or role.
  if (
    target.role === 'provincial_director' &&
    target.status === 'active' &&
    (newRole !== 'provincial_director' || newStatus === 'blocked')
  ) {
    const service = isDemoMode() ? null : createAdminClient();
    if ((await countActiveProvincialDirectors(service)) <= 1) {
      return { error: 'The last active Provincial Director cannot be changed.' };
    }
  }

  const { ip, userAgent } = await requestMeta();
  const detail = JSON.stringify({ target: target.email, changes });

  if (isDemoMode()) {
    const profile = findProfileById(target.id)!;
    profile.fullName = input.fullName;
    profile.email = newEmail;
    profile.phone = input.phone;
    profile.district = newDistrict;
    profile.designation = designation;
    profile.role = newRole;
    if (newStatus) profile.status = newStatus;
    touchProfile(profile);
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };

    const { error } = await service.from('profiles').update(changes).eq('id', target.id);
    if (error) return { error: messages.actionFailed };

    const meta: Record<string, unknown> = {};
    if (target.email.toLowerCase() !== newEmail) meta.email = newEmail;
    if (target.fullName !== input.fullName || target.phone !== input.phone || newDistrict !== (target.district ?? '')) {
      meta.user_metadata = {
        full_name: input.fullName,
        phone: input.phone,
        district: newDistrict,
      };
    }
    if (target.role !== newRole) {
      meta.app_metadata = { role: newRole };
    }
    if (Object.keys(meta).length > 0) {
      await service.auth.admin.updateUserById(target.id, meta);
    }
  }

  await recordAuthEvent('account_updated', {
    userId: target.id,
    email: newEmail,
    ip,
    userAgent,
    details: detail,
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}

/** Soft-delete an account: deleted_at is set, audit history is kept. */
export async function deleteUserAccount(userId: string): Promise<AdminActionResult> {
  const actor = await requireAccountActor();
  if (!actor) return { error: messages.sessionExpired };

  const target = isDemoMode()
    ? findProfileById(userId)
    : await getPortalProfileById(userId);
  if (!target || target.deletedAt) return { error: messages.actionFailed };
  if (!canModifyAccount(actor, target)) return { error: messages.permissionDenied };
  if (target.id === actor.id) {
    return { error: 'You cannot delete your own account.' };
  }

  if (target.role === 'provincial_director' && target.status === 'active') {
    const service = isDemoMode() ? null : createAdminClient();
    if ((await countActiveProvincialDirectors(service)) <= 1) {
      return { error: 'The last active Provincial Director cannot be deleted.' };
    }
  }

  const { ip, userAgent } = await requestMeta();

  if (isDemoMode()) {
    deleteProfile(target.id);
  } else {
    const service = createAdminClient();
    if (!service) return { error: CONFIG_ERROR };
    const { error } = await service
      .from('profiles')
      .update({ deleted_at: new Date().toISOString(), status: 'deactivated' })
      .eq('id', target.id);
    if (error) return { error: messages.actionFailed };
    try {
      await service.auth.admin.deleteUser(target.id);
    } catch {
      // Profile is already soft-deleted; auth cleanup is best effort.
    }
  }

  await recordAuthEvent('account_deleted', {
    userId: target.id,
    email: target.email,
    ip,
    userAgent,
    details: JSON.stringify({ target: target.email, role: target.role }),
  });

  const { revalidatePath } = await import('next/cache');
  revalidatePath('/admin/users');
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/audit-log');
  return { ok: true };
}
