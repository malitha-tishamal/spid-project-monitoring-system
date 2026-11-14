import 'server-only';
import { isAdminRole, ROLE_LABEL, type Role } from '@/lib/auth/roles';
import { MAX_FAILED_ATTEMPTS } from '@/lib/auth/config';
import { DEMO_ACCOUNTS, type SeedAccount } from '@/lib/auth/demo-accounts';
import type { AccountStatus } from '@/lib/auth/status';

export type DemoProfile = {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
  designation: string;
  district: string;
  phone: string;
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
};

export const AUDIT_EVENTS = [
  'login_success',
  'login_failed',
  'account_blocked',
  'account_approved',
  'account_rejected',
  'account_unblocked',
  'password_reset_requested',
  'password_changed',
  'session_expired',
  'logout',
  'account_updated',
  'account_deleted',
] as const;

export type AuditEvent = (typeof AUDIT_EVENTS)[number];

export type DemoAuditEntry = {
  id: string;
  userId: string | null;
  email: string;
  event: AuditEvent;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  details?: string | null;
};

type DemoState = {
  profiles: DemoProfile[];
  audit: DemoAuditEntry[];
};

const globalStore = globalThis as unknown as { __spipmsDemoState?: DemoState };

function iso(offsetMinutes = 0): string {
  return new Date(Date.now() - offsetMinutes * 60_000).toISOString();
}

function fromSeed(seed: SeedAccount, index: number): DemoProfile {
  return {
    id: seed.id,
    email: seed.email,
    password: seed.password,
    fullName: seed.fullName,
    role: seed.role,
    designation: seed.designation,
    district: seed.district,
    phone: seed.phone,
    status: seed.status,
    failedAttempts: 0,
    lastFailedAt: null,
    blockedAt: seed.status === 'blocked' ? iso(95) : null,
    blockedReason: seed.blockedReason ?? null,
    approvedBy: seed.status === 'active' ? 'demo-admin' : null,
    approvedAt: seed.status === 'active' ? iso(60 * 24 * 30 + index) : null,
    lastLoginAt: seed.status === 'active' ? iso(120 + index * 7) : null,
    createdAt: iso(60 * 24 * (45 + index)),
    updatedAt: iso(60 * 24 * (45 + index)),
    deletedAt: null,
    emailVerified: seed.status === 'active',
  };
}

function seedState(): DemoState {
  const profiles = DEMO_ACCOUNTS.map(fromSeed);
  return {
    profiles,
    audit: [
      {
        id: 'seed-audit-1',
        userId: 'demo-admin',
        email: 'jayasuriya@spid.gov.lk',
        event: 'login_success',
        ip: '10.24.8.14',
        userAgent: 'Departmental workstation',
        createdAt: iso(18),
      },
      {
        id: 'seed-audit-2',
        userId: 'demo-officer',
        email: 'nimal.fernando@spid.gov.lk',
        event: 'account_approved',
        ip: '10.24.8.14',
        userAgent: 'Departmental workstation',
        createdAt: iso(60 * 26),
      },
      {
        id: 'seed-audit-3',
        userId: 'demo-blocked',
        email: 'ruwan.jayawardena@spid.gov.lk',
        event: 'account_blocked',
        ip: '10.24.11.72',
        userAgent: 'Chrome 131 · Windows',
        createdAt: iso(95),
      },
      {
        id: 'seed-audit-4',
        userId: null,
        email: 'unknown@spid.gov.lk',
        event: 'login_failed',
        ip: '10.24.11.72',
        userAgent: 'Chrome 131 · Windows',
        createdAt: iso(96),
      },
    ],
  };
}

function state(): DemoState {
  if (!globalStore.__spipmsDemoState) globalStore.__spipmsDemoState = seedState();
  return globalStore.__spipmsDemoState;
}

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

let counter = 0;
function id(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

export function listProfiles(): DemoProfile[] {
  return [...state().profiles];
}

export function findProfileByEmail(email: string): DemoProfile | undefined {
  return state().profiles.find((profile) => profile.email === normalize(email));
}

export function findProfileById(profileId: string): DemoProfile | undefined {
  return state().profiles.find((profile) => profile.id === profileId);
}

export function registerProfile(input: {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  role: Role;
  district?: string;
}): DemoProfile {
  const profiles = state().profiles;
  const district = input.role === 'provincial_director' ? '' : (input.district ?? '');
  const profile: DemoProfile = {
    id: id('demo-reg'),
    email: normalize(input.email),
    password: input.password,
    fullName: input.fullName,
    role: input.role,
    designation: district
      ? `${ROLE_LABEL[input.role]} — ${district}`
      : ROLE_LABEL[input.role],
    district,
    phone: input.phone,
    status: 'pending',
    failedAttempts: 0,
    lastFailedAt: null,
    blockedAt: null,
    blockedReason: null,
    approvedBy: null,
    approvedAt: null,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deletedAt: null,
    emailVerified: false,
  };
  profiles.unshift(profile);
  return profile;
}

export function markLogin(profile: DemoProfile): void {
  profile.lastLoginAt = new Date().toISOString();
  profile.failedAttempts = 0;
  profile.lastFailedAt = null;
}

export function touchProfile(profile: DemoProfile): void {
  profile.updatedAt = new Date().toISOString();
}

export function deleteProfile(profileId: string): DemoProfile | undefined {
  const profile = findProfileById(profileId);
  if (!profile || profile.deletedAt) return undefined;
  profile.deletedAt = new Date().toISOString();
  profile.updatedAt = profile.deletedAt;
  return profile;
}

export function registerFailedLogin(email: string): {
  profile: DemoProfile | undefined;
  attempts: number;
  blocked: boolean;
} {
  const profile = findProfileByEmail(email);
  if (!profile) return { profile: undefined, attempts: 0, blocked: false };

  profile.failedAttempts += 1;
  profile.lastFailedAt = new Date().toISOString();
  const blocked = profile.failedAttempts >= MAX_FAILED_ATTEMPTS;
  if (blocked) {
    profile.status = 'blocked';
    profile.blockedAt = new Date().toISOString();
    profile.blockedReason = 'Too many failed sign-in attempts';
  }
  return { profile, attempts: profile.failedAttempts, blocked };
}

export function approveProfile(
  profileId: string,
  options: { adminId: string; role?: Role; district?: string },
): DemoProfile | undefined {
  const profile = findProfileById(profileId);
  if (!profile) return undefined;
  profile.status = 'active';
  profile.failedAttempts = 0;
  profile.lastFailedAt = null;
  profile.blockedAt = null;
  profile.blockedReason = null;
  profile.approvedBy = options.adminId;
  profile.approvedAt = new Date().toISOString();
  profile.emailVerified = true;
  if (options.role) profile.role = options.role;
  if (options.district !== undefined) {
    profile.district = profile.role === 'provincial_director' ? '' : options.district;
    profile.designation = profile.district
      ? `${ROLE_LABEL[profile.role]} — ${profile.district}`
      : ROLE_LABEL[profile.role];
  }
  return profile;
}

export function rejectProfile(profileId: string, adminId: string): DemoProfile | undefined {
  const profile = findProfileById(profileId);
  if (!profile) return undefined;
  profile.status = 'rejected';
  profile.approvedBy = adminId;
  profile.approvedAt = new Date().toISOString();
  return profile;
}

export function deactivateProfile(profileId: string): DemoProfile | undefined {
  const profile = findProfileById(profileId);
  if (!profile) return undefined;
  profile.status = 'deactivated';
  return profile;
}

export function reactivateProfile(profileId: string, adminId: string): DemoProfile | undefined {
  return approveProfile(profileId, { adminId });
}

export function changeProfileRole(
  profileId: string,
  role: Role,
  district?: string,
): DemoProfile | undefined {
  const profile = findProfileById(profileId);
  if (!profile) return undefined;
  profile.role = role;
  if (role === 'provincial_director') {
    profile.district = '';
  } else if (district) {
    profile.district = district;
  }
  profile.designation = profile.district
    ? `${ROLE_LABEL[role]} — ${profile.district}`
    : ROLE_LABEL[role];
  return profile;
}

export function countActiveAdmins(): number {
  return state().profiles.filter(
    (profile) => isAdminRole(profile.role) && profile.status === 'active',
  ).length;
}

export function recordAudit(
  event: AuditEvent,
  entry: {
    userId?: string | null;
    email: string;
    ip?: string | null;
    userAgent?: string | null;
    details?: string | null;
  },
): void {
  state().audit.unshift({
    id: id('audit'),
    userId: entry.userId ?? null,
    email: normalize(entry.email),
    event,
    ip: entry.ip ?? null,
    userAgent: entry.userAgent ?? null,
    createdAt: new Date().toISOString(),
    details: entry.details ?? null,
  });
  state().audit = state().audit.slice(0, 250);
}

export function listAudit(): DemoAuditEntry[] {
  return [...state().audit];
}
