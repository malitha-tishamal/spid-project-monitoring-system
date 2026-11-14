'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import type { SessionUser } from '@/lib/auth/types';
import { SessionTimer } from './SessionTimer';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { UserAvatarProvider } from './UserAvatarContext';

const PAGE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Provincial Overview',
  '/admin/users': 'User Management',
  '/admin/audit-log': 'Security Logs',
  '/admin/profile': 'Profile Management',
  '/officer/dashboard': 'Field Operations',
  '/officer/profile': 'Profile Management',
};

type PortalShellProps = {
  user: SessionUser;
  dateLabel: string;
  pendingCount?: number;
  sessionExpiresAt?: number;
  children: ReactNode;
};

export function PortalShell({
  user,
  dateLabel,
  pendingCount,
  sessionExpiresAt,
  children,
}: PortalShellProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <UserAvatarProvider initialUrl={user.avatarUrl ?? null}>
    <div className="min-h-screen bg-portal-canvas">
      <Sidebar
        user={user}
        open={open}
        onClose={() => setOpen(false)}
        pendingCount={pendingCount}
      />

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-[272px]">
        <Topbar
          user={user}
          dateLabel={dateLabel}
          pageTitle={PAGE_TITLES[pathname] ?? 'Portal'}
          onMenu={() => setOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1480px]">{children}</div>
        </main>

        <footer className="mt-auto border-t border-portal-line bg-transparent px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-3 text-xs text-portal-muted">
            <p>
              © 2026 Southern Provincial Irrigation Department. All rights reserved. • Secure Archival &amp; Monitoring Portal
            </p>
            <div className="flex items-center gap-4 text-xs font-medium text-portal-subtext">
              <span className="hover:text-primary-600 transition-colors cursor-pointer">SPID Helpdesk</span>
              <span>·</span>
              <span className="hover:text-primary-600 transition-colors cursor-pointer">Archival Protocols</span>
              <span>·</span>
              <span className="hover:text-primary-600 transition-colors cursor-pointer">Security Policy</span>
            </div>
          </div>
        </footer>
      </div>

      {sessionExpiresAt ? <SessionTimer expiresAt={sessionExpiresAt} /> : null}
    </div>
    </UserAvatarProvider>
  );
}
