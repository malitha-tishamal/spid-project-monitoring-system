import type { Role } from './roles';

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  district: string;
  designation: string;
  phone: string;
  /** Server-written Supabase Storage object key, e.g. `<uuid>/<epoch>.png`. */
  avatarPath?: string | null;
  /** Public URL for avatarPath, already validated; null when absent. */
  avatarUrl?: string | null;
  /** ISO timestamp of the last profile update (Asia/Colombo display is a client concern). */
  updatedAt?: string | null;
  auth: 'supabase' | 'demo';
};
