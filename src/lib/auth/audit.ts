import 'server-only';
import { headers } from 'next/headers';
import { isDemoMode } from '@/lib/auth/config';
import { recordAudit, type AuditEvent } from '@/lib/demo/store';
import { createAdminClient } from '@/lib/supabase/admin';

export type { AuditEvent };

export async function requestMeta(): Promise<{ ip: string | null; userAgent: string | null }> {
  const headerStore = await headers();
  const forwarded = headerStore.get('x-forwarded-for');
  return {
    ip: forwarded?.split(',')[0]?.trim() ?? headerStore.get('x-real-ip') ?? null,
    userAgent: headerStore.get('user-agent'),
  };
}

export async function recordAuthEvent(
  event: AuditEvent,
  entry: {
    userId?: string | null;
    email: string;
    ip?: string | null;
    userAgent?: string | null;
    details?: string | null;
  },
): Promise<void> {
  try {
    if (isDemoMode()) {
      recordAudit(event, entry);
      return;
    }

    const admin = createAdminClient();
    if (!admin) return;
    await admin.from('auth_audit_log').insert({
      user_id: entry.userId ?? null,
      email: entry.email.toLowerCase(),
      event,
      ip: entry.ip ?? null,
      user_agent: entry.userAgent ?? null,
      details: entry.details ?? null,
    });
  } catch {
    // Audit failures must never break authentication.
  }
}
