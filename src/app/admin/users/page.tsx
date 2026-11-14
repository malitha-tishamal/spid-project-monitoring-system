import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { UserManagement } from '@/components/admin/UserManagement';
import { Badge } from '@/components/ui/Badge';
import { isAdminRole } from '@/lib/auth/roles';
import { getSessionUser } from '@/lib/auth/session';
import { countPendingProfiles, listPortalProfiles } from '@/lib/users';

export const metadata: Metadata = {
  title: 'User Management',
};

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (!isAdminRole(user.role)) redirect('/officer/dashboard');

  const allProfiles = await listPortalProfiles();
  // District Administrators only see their own district's accounts plus the
  // province-wide Provincial Director directory (view only).
  const profiles =
    user.role === 'provincial_director'
      ? allProfiles
      : allProfiles.filter(
          (profile) =>
            profile.role === 'provincial_director' || profile.district === user.district,
        );

  const pending = profiles.filter((profile) => profile.status === 'pending').length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-portal-ink tracking-tight sm:text-[28px]">
            User Management
          </h1>
          <p className="mt-1 max-w-[620px] text-xs text-portal-subtext leading-relaxed sm:text-[13px]">
            {user.role === 'provincial_director'
              ? 'Register Provincial Directors, Administrators and Technical Officers, approve account requests and control the full account lifecycle. Every change is audited.'
              : 'View the administrator directory and register new administrators for your district. Approvals and lifecycle controls rest with the Provincial Director.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone={pending > 0 ? 'warning' : 'success'}>
            {pending > 0 ? `${pending} pending approval` : 'No pending approvals'}
          </Badge>
          <span className="inline-flex items-center gap-2 rounded-full border border-portal-line bg-white px-3.5 py-1.5 text-xs font-bold text-portal-subtext shadow-sm dark:bg-portal-surface">
            <ShieldCheck className="h-3.5 w-3.5 text-portal-muted" strokeWidth={2} />
            Admin only
          </span>
        </div>
      </header>

      <UserManagement
        profiles={profiles}
        currentUserId={user.id}
        currentRole={user.role}
        currentDistrict={user.district}
      />
    </div>
  );
}
