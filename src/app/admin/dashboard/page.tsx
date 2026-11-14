import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { getOverviewSummary } from '@/lib/monitoring/queries';
import { OverviewDashboard } from '@/components/monitoring/OverviewDashboard';
import type { SessionUser } from '@/lib/auth/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Provincial Overview' };

export default async function AdminDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'technical_officer') redirect('/officer/dashboard');
  const summary = await getOverviewSummary(user);
  return <OverviewDashboard initial={summary} user={user as SessionUser} basePath="/admin" />;
}
