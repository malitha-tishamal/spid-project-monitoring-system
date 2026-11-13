import { getAuthSecret } from './config';
import { isRole, type Role } from './roles';

export type DemoSession = {
  sub: string;
  email: string;
  name: string;
  role: Role;
  district: string;
  designation: string;
  exp: number;
};

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function getKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function createDemoSession(input: Omit<DemoSession, 'exp'>): Promise<string> {
  const secret = getAuthSecret();
  if (!secret) throw new Error('SESSION_SECRET is not configured.');

  const lifetime = 60 * 60;
  const payload: DemoSession = { ...input, exp: Math.floor(Date.now() / 1000) + lifetime };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', await getKey(secret), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyDemoSession(token: string): Promise<DemoSession | null> {
  const secret = getAuthSecret();
  if (!secret) return null;

  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await getKey(secret),
      fromBase64Url(signature) as BufferSource,
      encoder.encode(body),
    );
    if (!valid) return null;

    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as DemoSession;
    if (
      typeof payload.exp !== 'number' ||
      payload.exp * 1000 < Date.now() ||
      !isRole(payload.role) ||
      typeof payload.sub !== 'string'
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
