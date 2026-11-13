import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { PortalShell } from '@/components/portal/PortalShell';
import { isAdminRole, ROLE_HOME } from '@/lib/auth/roles';
import { getSessionUser } from '@/lib/auth/session';
import { readSessionMeta } from '@/lib/session';
import { countPendingProfiles } from '@/lib/users';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();

  if (!user) redirect('/login');
  if (!isAdminRole(user.role)) redirect(ROLE_HOME[user.role]);

  const [pendingCount, meta] = await Promise.all([
    countPendingProfiles(),
    readSessionMeta(await cookies()),
  ]);

  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <PortalShell
      user={user}
      dateLabel={dateLabel}
      pendingCount={pendingCount}
      sessionExpiresAt={meta.expiresAt}
    >
      {children}
    </PortalShell>
  );
}
