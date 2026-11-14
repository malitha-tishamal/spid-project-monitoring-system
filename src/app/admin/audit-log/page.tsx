import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { AuditLogTable } from '@/components/admin/AuditLogTable';
import { isAdminRole } from '@/lib/auth/roles';
import { getSessionUser } from '@/lib/auth/session';
import { listAuditEntries } from '@/lib/users';

export const metadata: Metadata = {
  title: 'Audit & Compliance',
};

export const dynamic = 'force-dynamic';

export default async function AdminAuditLogPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (!isAdminRole(user.role)) redirect('/officer/dashboard');

  const entries = await listAuditEntries(200);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-portal-ink tracking-tight sm:text-[28px]">
            Security Logs &amp; Audit Trail
          </h1>
          <p className="mt-1 max-w-[640px] text-xs text-portal-subtext leading-relaxed sm:text-[13px]">
            Every sign-in, failed attempt, approval and account change is recorded with its source
            address for departmental review.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-portal-line bg-white px-3.5 py-1.5 text-xs font-bold text-portal-subtext shadow-sm dark:bg-portal-surface">
          <LockKeyhole className="h-3.5 w-3.5 text-portal-muted" strokeWidth={2} />
          Admin read only
        </span>
      </header>

      <AuditLogTable entries={entries} />

      <p className="text-[10px] leading-relaxed text-neutral-500">
        Audit records are retained for seven years. Access is restricted to administrators by
        row-level security under the Computer Crimes Act No. 24 of 2007.
      </p>
    </div>
  );
}
