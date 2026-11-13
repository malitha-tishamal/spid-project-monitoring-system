import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { ProfileManagement } from '@/components/portal/ProfileManagement';

export const metadata: Metadata = { title: 'Profile Management' };

export default async function OfficerProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'technical_officer') redirect('/admin/dashboard');

  return <ProfileManagement user={user} />;
}
