export const ACCOUNT_STATUSES = [
  'pending',
  'active',
  'blocked',
  'rejected',
  'deactivated',
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const STATUS_LABEL: Record<AccountStatus, string> = {
  pending: 'Pending',
  active: 'Active',
  blocked: 'Blocked',
  rejected: 'Rejected',
  deactivated: 'Deactivated',
};

export const STATUS_TONE: Record<
  AccountStatus,
  'primary' | 'success' | 'danger' | 'warning' | 'neutral' | 'info'
> = {
  pending: 'warning',
  active: 'success',
  blocked: 'danger',
  rejected: 'neutral',
  deactivated: 'neutral',
};

export function isAccountStatus(value: unknown): value is AccountStatus {
  return typeof value === 'string' && (ACCOUNT_STATUSES as readonly string[]).includes(value);
}

export function draftProfileFields(profile: {
  status?: unknown;
  failed_attempts?: unknown;
}): { status: AccountStatus; failedAttempts: number } {
  return {
    status: isAccountStatus(profile.status) ? profile.status : 'pending',
    failedAttempts:
      typeof profile.failed_attempts === 'number' ? profile.failed_attempts : 0,
  };
}
