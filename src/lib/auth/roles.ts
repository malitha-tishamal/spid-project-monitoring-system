export const ROLES = ['admin', 'technical_officer'] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_HOME: Record<Role, string> = {
  admin: '/admin/dashboard',
  technical_officer: '/officer/dashboard',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Provincial Director',
  technical_officer: 'Technical Officer',
};

export const ROLE_SCOPE: Record<Role, string> = {
  admin: 'Provincial Command',
  technical_officer: 'Field Operations',
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function roleFromMetadata(...sources: unknown[]): Role | null {
  for (const source of sources) {
    if (source && typeof source === 'object') {
      const role = (source as Record<string, unknown>).role;
      if (isRole(role)) return role;
    }
  }
  return null;
}
