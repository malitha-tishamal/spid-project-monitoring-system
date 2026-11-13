import type { Role } from './roles';

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  district: string;
  designation: string;
  auth: 'supabase' | 'demo';
};
