import type { Role } from './roles';

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  designation: string;
  auth: 'supabase' | 'demo';
};
