import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { UserManagement } from '@/components/admin/UserManagement';
import { Badge } from '@/components/ui/Badge';
import { isAdminRole } from '@/lib/auth/roles';
import { getSessionUser } from '@/lib/auth/session';
import { countActiveAdmins, listPortalProfiles } from '@/lib/users';

export const metadata: Metadata = {
  title: 'User Management',
};

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (!isAdminRole(user.role)) redirect('/officer/dashboard');

  const [profiles, activeAdminCount] = await Promise.all([
    listPortalProfiles(),
    countActiveAdmins(),
  ]);

  const pending = profiles.filter((profile) => profile.status === 'pending').length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-neutral-400">
            Access Control · Provincial Command
          </p>
          <h1 className="mt-2 font-heading text-[25px] font-semibold leading-tight tracking-[-0.01em] text-portal-ink sm:text-[28px]">
            User Management
          </h1>
          <p className="mt-1.5 max-w-[620px] text-[12.5px] leading-relaxed text-neutral-500">
            {user.role === 'provincial_director'
              ? 'Register Provincial Directors, Administrators and Technical Officers, approve account requests and control the full account lifecycle. Every change is audited.'
              : 'View the administrator directory and register new administrators for your district. Approvals and lifecycle controls rest with the Provincial Director.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={pending > 0 ? 'warning' : 'success'}>
            {pending > 0 ? `${pending} pending approval` : 'No pending approvals'}
          </Badge>
          <span className="inline-flex items-center gap-1.5 border border-portal-line bg-white px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-neutral-500">
            <ShieldCheck className="h-3 w-3 text-neutral-400" strokeWidth={1.8} />
            Admin only
          </span>
        </div>
      </header>

      <UserManagement
        profiles={profiles}
        currentUserId={user.id}
        currentRole={user.role}
        currentDistrict={user.district}
        activeAdminCount={activeAdminCount}
      />
    </div>
  );
}
