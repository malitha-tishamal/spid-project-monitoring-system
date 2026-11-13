import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { PortalShell } from '@/components/portal/PortalShell';
import { ROLE_HOME } from '@/lib/auth/roles';
import { getSessionUser } from '@/lib/auth/session';
import { readSessionMeta } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function OfficerLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();

  if (!user) redirect('/login');
  if (user.role !== 'technical_officer') redirect(ROLE_HOME[user.role]);

  const meta = await readSessionMeta(await cookies());

  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <PortalShell user={user} dateLabel={dateLabel} sessionExpiresAt={meta.expiresAt}>
      {children}
    </PortalShell>
  );
}
