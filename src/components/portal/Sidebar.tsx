'use client';

import {
  BellRing,
  ClipboardCheck,
  Database,
  Droplets,
  FolderKanban,
  Landmark,
  LayoutDashboard,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  UploadCloud,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from '@/lib/auth/actions';
import { ROLE_LABEL, ROLE_SCOPE } from '@/lib/auth/roles';
import type { SessionUser } from '@/lib/auth/types';
import { cn, initials } from '@/lib/utils';

type NavItem = {
  label: string;
  icon: LucideIcon;
  href?: string;
  soon?: boolean;
};

type NavGroup = {
  heading: string;
  items: NavItem[];
};

const ADMIN_NAV: NavGroup[] = [
  {
    heading: 'Provincial Command',
    items: [
      { label: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'Project Registry', icon: FolderKanban, soon: true },
      { label: 'Field Inspections', icon: ClipboardCheck, soon: true },
      { label: 'Budget & Finance', icon: Landmark, soon: true },
    ],
  },
  {
    heading: 'Records & Assurance',
    items: [
      { label: 'Digital Asset Vault', icon: Database, soon: true },
      { label: 'Officer Directory', icon: Users, soon: true },
      { label: 'Audit & Compliance', icon: ShieldCheck, soon: true },
      { label: 'Notifications', icon: BellRing, soon: true },
    ],
  },
];

const OFFICER_NAV: NavGroup[] = [
  {
    heading: 'Field Operations',
    items: [
      { label: 'My Dashboard', href: '/officer/dashboard', icon: LayoutDashboard },
      { label: 'Assigned Projects', icon: FolderKanban, soon: true },
      { label: 'Site Visits', icon: MapPin, soon: true },
      { label: 'Asset Uploads', icon: UploadCloud, soon: true },
    ],
  },
  {
    heading: 'Reporting',
    items: [
      { label: 'Field Reports', icon: ClipboardCheck, soon: true },
      { label: 'Notifications', icon: BellRing, soon: true },
      { label: 'Preferences', icon: Settings, soon: true },
    ],
  },
];

type SidebarProps = {
  user: SessionUser;
  open: boolean;
  onClose: () => void;
};

export function Sidebar({ user, open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const groups = user.role === 'admin' ? ADMIN_NAV : OFFICER_NAV;

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-portal-ink/50 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-portal-navy text-white transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-white">
            <Droplets className="h-5 w-5 text-primary-700" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <p className="font-heading text-[12px] font-semibold uppercase leading-[1.3] tracking-[0.02em] text-white">
              Southern Provincial
              <br />
              Irrigation Dept.
            </p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.18em] text-white/40">
              SPIPMS · GOV.LK
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="ml-auto p-1 text-white/50 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/10 px-5 py-2.5">
          <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/35">
            Signed in as
          </p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-secondary-300">
            {ROLE_SCOPE[user.role]}
          </p>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-3">
          {groups.map((group) => (
            <div key={group.heading} className="mb-5 last:mb-2">
              <p className="px-2 pb-2 font-mono text-[8px] uppercase tracking-[0.18em] text-white/35">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = item.href === pathname;
                  const Icon = item.icon;

                  if (item.href && !item.soon) {
                    return (
                      <li key={item.label}>
                        <Link
                          href={item.href}
                          className={cn(
                            'flex items-center gap-2.5 border-l-2 px-2.5 py-2 text-[11.5px] transition-colors',
                            active
                              ? 'border-secondary-400 bg-white/10 font-medium text-white'
                              : 'border-transparent text-white/60 hover:bg-white/5 hover:text-white',
                          )}
                          aria-current={active ? 'page' : undefined}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                          {item.label}
                        </Link>
                      </li>
                    );
                  }

                  return (
                    <li key={item.label}>
                      <span
                        title="Available in a future release"
                        className="flex cursor-default items-center gap-2.5 border-l-2 border-transparent px-2.5 py-2 text-[11.5px] text-white/35"
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                        {item.label}
                        <span className="ml-auto border border-white/10 px-1 py-px font-mono text-[7px] uppercase tracking-[0.1em] text-white/25">
                          Soon
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/15 bg-white/5 font-mono text-[10px] font-semibold text-white/80">
              {initials(user.fullName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-white/90">{user.fullName}</p>
              <p className="truncate font-mono text-[7.5px] uppercase tracking-[0.12em] text-white/40">
                {ROLE_LABEL[user.role]}
              </p>
            </div>
          </div>

          <form action={signOut}>
            <button
              type="submit"
              className="mt-1 flex w-full items-center gap-2.5 px-2.5 py-2 text-[11px] text-white/55 transition-colors hover:bg-white/5 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
              Sign out
            </button>
          </form>

          <p className="mt-2 px-2.5 font-mono text-[7px] uppercase leading-[1.6] tracking-[0.1em] text-white/25">
            Restricted system · Computer Crimes Act No. 24 of 2007
          </p>
        </div>
      </aside>
    </>
  );
}
