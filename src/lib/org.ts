import type { Role } from '@/lib/auth/roles';

export const DISTRICTS = ['Galle', 'Matara', 'Hambantota'] as const;

export type District = (typeof DISTRICTS)[number];

export function isDistrict(value: unknown): value is District {
  return typeof value === 'string' && (DISTRICTS as readonly string[]).includes(value);
}

export function districtSlug(name: string): string {
  return name.trim().toLowerCase();
}

/** Districts a user may see: PD gets the whole province, admin/TO only their own. */
export function visibleDistricts(role: Role, district: string | null | undefined): District[] {
  if (role === 'provincial_director') return [...DISTRICTS];
  const own = district ? districtSlug(district) : '';
  return own ? DISTRICTS.filter((d) => districtSlug(d) === own) : [];
}
