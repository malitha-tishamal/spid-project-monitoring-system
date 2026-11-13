'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import type { SessionUser } from '@/lib/auth/types';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

const PAGE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Provincial Overview',
  '/officer/dashboard': 'Field Operations',
};

type PortalShellProps = {
  user: SessionUser;
  dateLabel: string;
  children: ReactNode;
};

export function PortalShell({ user, dateLabel, children }: PortalShellProps) {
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
    <div className="min-h-screen bg-portal-canvas">
      <Sidebar user={user} open={open} onClose={() => setOpen(false)} />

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

        <footer className="border-t border-portal-line bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-neutral-400">
              © 2026 Southern Provincial Irrigation Department · SPIPMS v1.0
            </p>
            <p className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-neutral-400">
              Official Use Only · Data Classification: OFFICIAL
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
