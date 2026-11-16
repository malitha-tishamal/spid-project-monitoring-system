import 'server-only';
import { isDemoMode } from '@/lib/auth/config';
import { isAccountStatus, type AccountStatus } from '@/lib/auth/status';
import { ADMIN_ROLES, isAdminRole, isRole, type Role } from '@/lib/auth/roles';
import {
  findProfileByEmail,
  findProfileById,
  listAudit,
  listProfiles,
  type DemoProfile,
} from '@/lib/demo/store';
import { createAdminClient } from '@/lib/supabase/admin';
import { avatarPublicUrl } from '@/lib/supabase/storage';

export type PortalProfile = {
  id: string;
  email: string;
  fullName: string;
  designation: string;
  district: string;
  phone: string;
  role: Role;
  status: AccountStatus;
  failedAttempts: number;
  lastFailedAt: string | null;
  blockedAt: string | null;
  blockedReason: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  emailVerified: boolean;
  avatarUrl?: string | null;
};

export type AuditRow = {
  id: string;
  userId: string | null;
  email: string;
  event: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  details: string | null;
};

function fromDemo(profile: DemoProfile): PortalProfile {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    designation: profile.designation,
    district: profile.district,
    phone: profile.phone,
    role: profile.role,
    status: profile.status,
    failedAttempts: profile.failedAttempts,
    lastFailedAt: profile.lastFailedAt,
    blockedAt: profile.blockedAt,
    blockedReason: profile.blockedReason,
    approvedBy: profile.approvedBy,
    approvedAt: profile.approvedAt,
    lastLoginAt: profile.lastLoginAt,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    deletedAt: profile.deletedAt,
    emailVerified: profile.emailVerified,
    avatarUrl: null,
  };
}

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  designation: string | null;
  district: string | null;
  phone: string | null;
  role: unknown;
  status: unknown;
  failed_attempts: number | null;
  last_failed_at: string | null;
  blocked_at: string | null;
  blocked_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
  email_verified_at?: string | null;
};

const PROFILE_COLUMNS_BASE =
  'id, email, full_name, designation, district, phone, role, status, failed_attempts, last_failed_at, blocked_at, blocked_reason, approved_by, approved_at, last_login_at, created_at';

const PROFILE_COLUMNS = `${PROFILE_COLUMNS_BASE}, updated_at, deleted_at, email_verified_at`;

/** True when PostgREST reports a missing column (migration not yet applied). */
function isMissingColumnError(error: { message?: string } | null): boolean {
  return Boolean(error?.message?.includes('does not exist'));
}

function fromRow(row: ProfileRow, avatarUrl?: string | null): PortalProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name ?? row.email.split('@')[0],
    designation: row.designation ?? '',
    district: row.district ?? '',
    phone: row.phone ?? '',
    role: isRole(row.role) ? row.role : 'technical_officer',
    status: isAccountStatus(row.status) ? row.status : 'pending',
    failedAttempts: row.failed_attempts ?? 0,
    lastFailedAt: row.last_failed_at,
    blockedAt: row.blocked_at,
    blockedReason: row.blocked_reason,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
    deletedAt: row.deleted_at ?? null,
    emailVerified: Boolean(row.email_verified_at),
    avatarUrl: avatarUrl ?? null,
  };
}

export function demoProfileByEmail(email: string): PortalProfile | null {
  const profile = findProfileByEmail(email);
  return profile ? fromDemo(profile) : null;
}

export function demoProfileById(id: string): PortalProfile | null {
  const profile = findProfileById(id);
  return profile ? fromDemo(profile) : null;
}

export async function listPortalProfiles(): Promise<PortalProfile[]> {
  if (isDemoMode()) {
    return listProfiles()
      .filter((profile) => !profile.deletedAt)
      .map(fromDemo);
  }

  const admin = createAdminClient();
  if (!admin) return [];

  const first = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  let rows = first.data as ProfileRow[] | null;
  if (isMissingColumnError(first.error)) {
    const retry = await admin
      .from('profiles')
      .select(PROFILE_COLUMNS_BASE)
      .order('created_at', { ascending: false });
    rows = retry.error ? null : (retry.data as ProfileRow[]);
  }
  if (!rows) return [];

  const avatarMap = new Map<string, string | null>();
  try {
    const { data: usersData } = await admin.auth.admin.listUsers();
    if (usersData?.users) {
      for (const u of usersData.users) {
        const meta = u.user_metadata as Record<string, unknown> | undefined;
        if (typeof meta?.avatar_path === 'string') {
          avatarMap.set(u.id, avatarPublicUrl(meta.avatar_path));
        }
      }
    }
  } catch {
    // Ignore error
  }

  return rows.map((r) => fromRow(r, avatarMap.get(r.id)));
}

export async function getPortalProfileByEmail(email: string): Promise<PortalProfile | null> {
  if (isDemoMode()) return demoProfileByEmail(email);

  const admin = createAdminClient();
  if (!admin) return null;

  const first = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .ilike('email', email.trim().toLowerCase())
    .maybeSingle();
  let row = first.data as ProfileRow | null;
  if (isMissingColumnError(first.error)) {
    const retry = await admin
      .from('profiles')
      .select(PROFILE_COLUMNS_BASE)
      .ilike('email', email.trim().toLowerCase())
      .maybeSingle();
    row = retry.error ? null : (retry.data as ProfileRow | null);
  }
  return row ? fromRow(row) : null;
}

export async function getPortalProfileById(id: string): Promise<PortalProfile | null> {
  if (isDemoMode()) return demoProfileById(id);

  const admin = createAdminClient();
  if (!admin) return null;

  const first = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  let row = first.data as ProfileRow | null;
  if (isMissingColumnError(first.error)) {
    const retry = await admin
      .from('profiles')
      .select(PROFILE_COLUMNS_BASE)
      .eq('id', id)
      .maybeSingle();
    row = retry.error ? null : (retry.data as ProfileRow | null);
  }
  return row ? fromRow(row) : null;
}

export async function countPendingProfiles(): Promise<number> {
  if (isDemoMode()) {
    return listProfiles().filter(
      (profile) => profile.status === 'pending' && !profile.deletedAt,
    ).length;
  }

  const admin = createAdminClient();
  if (!admin) return 0;
  const { count } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');
  return count ?? 0;
}

export async function countActiveAdmins(): Promise<number> {
  if (isDemoMode()) {
    return listProfiles().filter(
      (profile) =>
        isAdminRole(profile.role) && profile.status === 'active' && !profile.deletedAt,
    ).length;
  }

  const admin = createAdminClient();
  if (!admin) return 0;
  const { count } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .in('role', [...ADMIN_ROLES])
    .eq('status', 'active');
  return count ?? 0;
}

export async function listAuditEntries(limit = 120): Promise<AuditRow[]> {
  if (isDemoMode()) {
    return listAudit()
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((entry) => ({
        id: entry.id,
        userId: entry.userId,
        email: entry.email,
        event: entry.event,
        ip: entry.ip,
        userAgent: entry.userAgent,
        createdAt: entry.createdAt,
        details: entry.details ?? null,
      }));
  }

  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('auth_audit_log')
    .select('id, user_id, email, event, ip, user_agent, created_at, details')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (
    data as {
      id: string;
      user_id: string | null;
      email: string;
      event: string;
      ip: string | null;
      user_agent: string | null;
      created_at: string;
      details: string | null;
    }[]
  ).map((row) => ({
    id: row.id,
    userId: row.user_id,
    email: row.email,
    event: row.event,
    ip: row.ip,
    userAgent: row.user_agent,
    createdAt: row.created_at,
    details: row.details,
  }));
}
