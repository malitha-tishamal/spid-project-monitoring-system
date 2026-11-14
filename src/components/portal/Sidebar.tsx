'use client';

import {
  BellRing,
  ClipboardCheck,
  Database,
  FolderKanban,
  Globe2,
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
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useTransition } from 'react';
import { signOut, signOutEverywhere } from '@/lib/auth/actions';
import { isAdminRole, ROLE_LABEL, ROLE_SCOPE } from '@/lib/auth/roles';
import type { SessionUser } from '@/lib/auth/types';
import { cn } from '@/lib/utils';
import { Avatar } from './Avatar';
import { Modal } from '@/components/ui/Modal';

type NavItem = {
  label: string;
  icon: LucideIcon;
  href?: string;
  soon?: boolean;
  badge?: 'pending';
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
      { label: 'User Management', href: '/admin/users', icon: Users, badge: 'pending' },
      { label: 'Audit & Compliance', href: '/admin/audit-log', icon: ShieldCheck },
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
  pendingCount?: number;
};

export function Sidebar({ user, open, onClose, pendingCount = 0 }: SidebarProps) {
  const pathname = usePathname();
  const groups = isAdminRole(user.role) ? ADMIN_NAV : OFFICER_NAV;
  const roleLine =
    user.role === 'provincial_director' || !user.district
      ? ROLE_LABEL[user.role]
      : `${ROLE_LABEL[user.role]} · ${user.district}`;
  const profileHref = isAdminRole(user.role) ? '/admin/profile' : '/officer/profile';
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, startSignOut] = useTransition();

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-neutral-900/40 backdrop-blur-[2px] lg:hidden"
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-portal-line bg-portal-sidebar transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-3 border-b border-portal-line px-5 py-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-portal-line bg-white shadow-sm dark:bg-white">
            <Image
              src="/spid-logo.png"
              alt="SPID Logo"
              width={34}
              height={34}
              className="h-8 w-8 object-contain"
            />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-[14px] font-extrabold leading-tight tracking-tight text-portal-ink">
              SPID
            </p>
            <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.15em] text-portal-muted">
              PROJECT MONITORING
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="ml-auto rounded-lg p-1.5 text-portal-muted hover:bg-portal-input hover:text-portal-ink lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3.5 py-4">
          {groups.map((group) => (
            <div key={group.heading} className="mb-5 last:mb-2">
              <p className="px-3 pb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                {group.heading}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = item.href === pathname;
                  const Icon = item.icon;

                  if (item.href && !item.soon) {
                    return (
                      <li key={item.label}>
                        <Link
                          href={item.href}
                          className={cn(
                            'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition-all',
                            active
                              ? 'bg-primary-600 text-white shadow-glow'
                              : 'text-slate-900 hover:bg-slate-100 hover:text-black dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white',
                          )}
                          aria-current={active ? 'page' : undefined}
                        >
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0',
                              active ? 'text-white' : 'text-slate-700 dark:text-slate-300',
                            )}
                            strokeWidth={active ? 2.4 : 2}
                          />
                          <span className="truncate">{item.label}</span>
                          {item.badge === 'pending' && pendingCount > 0 ? (
                            <span
                              className={cn(
                                'ml-auto inline-flex min-w-[20px] justify-center rounded-full px-2 text-[9.5px] font-extrabold leading-[18px]',
                                active
                                  ? 'bg-white/25 text-white'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200',
                              )}
                            >
                              {pendingCount}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  }

                  return (
                    <li key={item.label}>
                      <span
                        title="Available in a future release"
                        className="flex cursor-default items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-bold text-slate-800 dark:text-slate-200"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-slate-700 dark:text-slate-300" strokeWidth={2} />
                        <span className="truncate">{item.label}</span>
                        <span className="ml-auto rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.08em] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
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

        <div className="border-t border-portal-line p-3.5">
          <div className="flex items-center gap-3 rounded-2xl border border-portal-line bg-portal-canvas/70 px-3.5 py-3 shadow-card dark:bg-portal-surface">
            <div className="relative shrink-0">
              <Avatar name={user.fullName} url={user.avatarUrl} size={38} />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-portal-surface" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-[13px] font-extrabold text-slate-950 dark:text-white">
                {user.fullName}
              </p>
              <p className="truncate text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-primary-600 dark:text-primary-400">
                {ROLE_LABEL[user.role] ?? roleLine}
              </p>
            </div>
            <Link
              href={profileHref}
              aria-label="Profile settings"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-white hover:text-black dark:text-slate-300 dark:hover:bg-portal-input"
            >
              <Settings className="h-4 w-4" strokeWidth={2} />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-danger-500 hover:bg-danger-600 text-white text-[12px] font-bold tracking-wide shadow-logout transition-all active:scale-[0.98]"
          >
            <span>LOG OUT</span>
            <LogOut className="h-3.5 w-3.5" strokeWidth={2.4} />
          </button>

          <p className="mt-2.5 px-2 text-center text-[8px] font-bold uppercase leading-[1.6] tracking-[0.08em] text-slate-500 dark:text-slate-400">
            Secure Portal · Computer Crimes Act No. 24 of 2007
          </p>
        </div>
      </aside>

      <Modal
        open={confirmLogout}
        tone="danger"
        title="Confirm Logout"
        description="Are you sure you want to log out of your account? Unsaved changes on open pages will be lost."
        onClose={() => setConfirmLogout(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmLogout(false)}
              className="h-9 rounded-xl border border-portal-line bg-white px-4 text-[11.5px] font-semibold text-neutral-600 transition-colors hover:bg-portal-input dark:bg-portal-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => startSignOut(async () => { setConfirmLogout(false); await signOutEverywhere(); })}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-portal-line px-4 text-[11.5px] font-semibold text-neutral-600 transition-colors hover:bg-portal-input disabled:opacity-50"
            >
              <Globe2 className="h-3.5 w-3.5" strokeWidth={1.8} />
              Everywhere
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => startSignOut(async () => { setConfirmLogout(false); await signOut(); })}
              className="flex h-9 items-center gap-1.5 rounded-xl bg-danger-600 px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-danger-700 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
              {signingOut ? 'Signing out…' : 'Logout'}
            </button>
          </>
        }
      >
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger-100 text-danger-600 dark:bg-danger-50">
            <LogOut className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <p className="text-[12px] leading-relaxed text-neutral-600">
            You are signed in as <span className="font-semibold text-portal-ink">{user.fullName}</span>{' '}
            ({roleLine}). Signing out ends this session and returns you to the official portal login.
          </p>
        </div>
      </Modal>
    </>
  );
}
