import { getSessionSecret } from '@/lib/auth/config';

export const SESSION_COOKIE = 'spid_session_started';
export const ACTIVITY_COOKIE = 'spid_last_activity';

export const SESSION_MAX_AGE_SECONDS = 60 * 60;
export const IDLE_TIMEOUT_SECONDS = 15 * 60;
export const SESSION_WARNING_SECONDS = 5 * 60;

type Stamp = {
  iat: number;
  exp: number;
  sub: string;
};

export type SessionReason = 'missing' | 'expired' | 'idle';

export type SessionValidation = {
  ok: boolean;
  reason?: SessionReason;
  startedAt?: number;
  lastActivity?: number;
  sub?: string;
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

async function sign(payload: Stamp, lifetimeSeconds: number): Promise<string> {
  const secret = getSessionSecret();
  if (!secret) throw new Error('SESSION_SECRET is not configured.');

  const now = Math.floor(Date.now() / 1000);
  const stamp: Stamp = { ...payload, iat: now, exp: now + lifetimeSeconds };
  const body = toBase64Url(encoder.encode(JSON.stringify(stamp)));
  const signature = await crypto.subtle.sign('HMAC', await getKey(secret), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

async function verify(token: string | undefined | null): Promise<Stamp | null> {
  const secret = getSessionSecret();
  if (!secret || !token) return null;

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

    const stamp = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as Stamp;
    if (
      typeof stamp.iat !== 'number' ||
      typeof stamp.exp !== 'number' ||
      typeof stamp.sub !== 'string'
    ) {
      return null;
    }
    return stamp;
  } catch {
    return null;
  }
}

export function createSessionStamp(sub: string): Promise<string> {
  return sign({ iat: 0, exp: 0, sub }, SESSION_MAX_AGE_SECONDS);
}

export function createActivityStamp(sub: string): Promise<string> {
  return sign({ iat: 0, exp: 0, sub }, IDLE_TIMEOUT_SECONDS);
}

export async function validateSession(
  sessionToken: string | undefined | null,
  activityToken: string | undefined | null,
  expectedSub?: string,
): Promise<SessionValidation> {
  if (!sessionToken || !activityToken) return { ok: false, reason: 'missing' };

  const started = await verify(sessionToken);
  const activity = await verify(activityToken);
  if (!started || !activity) return { ok: false, reason: 'missing' };
  if (expectedSub && (started.sub !== expectedSub || activity.sub !== expectedSub)) {
    return { ok: false, reason: 'missing' };
  }

  const now = Math.floor(Date.now() / 1000);
  if (started.exp <= now || now - started.iat >= SESSION_MAX_AGE_SECONDS) {
    return { ok: false, reason: 'expired', startedAt: started.iat };
  }
  if (activity.exp <= now || now - activity.iat >= IDLE_TIMEOUT_SECONDS) {
    return { ok: false, reason: 'idle', startedAt: started.iat };
  }

  return {
    ok: true,
    startedAt: started.iat,
    lastActivity: activity.iat,
    sub: started.sub,
  };
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export async function readSessionMeta(
  cookieStore: { get(name: string): { value: string } | undefined },
): Promise<{ ok: boolean; reason?: SessionReason; expiresAt?: number }> {
  const startedToken = cookieStore.get(SESSION_COOKIE)?.value;
  const activityToken = cookieStore.get(ACTIVITY_COOKIE)?.value;
  const result = await validateSession(startedToken, activityToken);
  if (!result.ok || !result.startedAt) {
    return { ok: false, reason: result.reason };
  }
  return {
    ok: true,
    expiresAt: (result.startedAt + SESSION_MAX_AGE_SECONDS) * 1000,
  };
}
