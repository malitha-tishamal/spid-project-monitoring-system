import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isAdminRole } from '@/lib/auth/roles';
import { getSessionUser } from '@/lib/auth/session';
import { ProfileManagement } from '@/components/portal/ProfileManagement';

export const metadata: Metadata = { title: 'Profile Management' };

export default async function AdminProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (!isAdminRole(user.role)) redirect('/officer/dashboard');

  return <ProfileManagement user={user} />;
}
