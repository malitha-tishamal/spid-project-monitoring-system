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
};

export type AuditRow = {
  id: string;
  userId: string | null;
  email: string;
  event: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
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
};

const PROFILE_COLUMNS =
  'id, email, full_name, designation, district, phone, role, status, failed_attempts, last_failed_at, blocked_at, blocked_reason, approved_by, approved_at, last_login_at, created_at';

function fromRow(row: ProfileRow): PortalProfile {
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
  if (isDemoMode()) return listProfiles().map(fromDemo);

  const admin = createAdminClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as ProfileRow[]).map(fromRow);
}

export async function getPortalProfileByEmail(email: string): Promise<PortalProfile | null> {
  if (isDemoMode()) return demoProfileByEmail(email);

  const admin = createAdminClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .ilike('email', email.trim().toLowerCase())
    .maybeSingle();
  if (error || !data) return null;
  return fromRow(data as ProfileRow);
}

export async function getPortalProfileById(id: string): Promise<PortalProfile | null> {
  if (isDemoMode()) return demoProfileById(id);

  const admin = createAdminClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return fromRow(data as ProfileRow);
}

export async function countPendingProfiles(): Promise<number> {
  if (isDemoMode()) {
    return listProfiles().filter((profile) => profile.status === 'pending').length;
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
      (profile) => isAdminRole(profile.role) && profile.status === 'active',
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
      }));
  }

  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('auth_audit_log')
    .select('id, user_id, email, event, ip, user_agent, created_at')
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
    }[]
  ).map((row) => ({
    id: row.id,
    userId: row.user_id,
    email: row.email,
    event: row.event,
    ip: row.ip,
    userAgent: row.user_agent,
    createdAt: row.created_at,
  }));
}
