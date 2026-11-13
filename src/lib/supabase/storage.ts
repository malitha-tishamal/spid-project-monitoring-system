import 'server-only';
import { SUPABASE_URL } from '@/lib/auth/config';

export const AVATAR_BUCKET = 'avatars';
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export const AVATAR_MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/** Server-written paths look like `<uuid>/<epoch-ms>.<ext>` — never trust other shapes. */
const AVATAR_PATH_PATTERN = /^[0-9a-f-]{36}\/\d{10,17}\.(png|jpg|jpeg|webp|gif)$/;

export function isAvatarPath(value: unknown): value is string {
  return typeof value === 'string' && AVATAR_PATH_PATTERN.test(value);
}

export function avatarPublicUrl(path: unknown): string | null {
  if (!SUPABASE_URL || !isAvatarPath(path)) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}
