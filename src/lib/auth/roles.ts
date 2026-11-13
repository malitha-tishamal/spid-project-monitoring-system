export const ROLES = ['provincial_director', 'admin', 'technical_officer'] as const;

export type Role = (typeof ROLES)[number];

export const ADMIN_ROLES = ['provincial_director', 'admin'] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ROLE_HOME: Record<Role, string> = {
  provincial_director: '/admin/dashboard',
  admin: '/admin/dashboard',
  technical_officer: '/officer/dashboard',
};

export const ROLE_LABEL: Record<Role, string> = {
  provincial_director: 'Provincial Director',
  admin: 'Administrator',
  technical_officer: 'Technical Officer',
};

export const ROLE_SCOPE: Record<Role, string> = {
  provincial_director: 'Provincial Command',
  admin: 'District Administration',
  technical_officer: 'Field Operations',
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  provincial_director: 'Province-wide oversight and account approvals',
  admin: 'District command and project administration',
  technical_officer: 'Field operations and project data entry',
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function isAdminRole(role: Role | null | undefined): role is AdminRole {
  return role === 'provincial_director' || role === 'admin';
}

export function roleWithDistrict(role: Role, district: string | null | undefined): string {
  const label = ROLE_LABEL[role];
  if (!district || role === 'provincial_director') return label;
  return `${label} · ${district}`;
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
