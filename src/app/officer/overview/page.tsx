import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function OfficerOverviewRedirect() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  redirect(user.role === 'technical_officer' ? '/officer/dashboard' : '/admin/dashboard');
}
