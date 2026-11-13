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
          <p className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-neutral-400">
            Records &amp; Assurance · Provincial Command
          </p>
          <h1 className="mt-2 font-heading text-[25px] font-semibold leading-tight tracking-[-0.01em] text-portal-ink sm:text-[28px]">
            Audit &amp; Compliance
          </h1>
          <p className="mt-1.5 max-w-[640px] text-[12.5px] leading-relaxed text-neutral-500">
            Every sign-in, failed attempt, approval and account change is recorded with its source
            address for departmental review.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 border border-portal-line bg-white px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-neutral-500">
          <LockKeyhole className="h-3 w-3 text-neutral-400" strokeWidth={1.8} />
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
