'use client';

import { Bell, Clock, MapPin, Menu, Moon, Sun } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils';

type TopbarProps = {
  user: SessionUser;
  pageTitle: string;
  dateLabel: string;
  onMenu: () => void;
};

const BREADCRUMBS: Record<string, { category: string; title: string }> = {
  '/admin/dashboard': { category: 'Overview', title: 'Provincial Command' },
  '/admin/users': { category: 'Administration', title: 'User Management' },
  '/admin/audit-log': { category: 'Assurance', title: 'Security Logs' },
  '/admin/profile': { category: 'System Settings', title: 'Profile Management' },
  '/officer/dashboard': { category: 'Field Operations', title: 'Staff Dashboard' },
  '/officer/profile': { category: 'System Settings', title: 'Profile Management' },
};

function LiveClock() {
  const [timeStr, setTimeStr] = useState<string>('');
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
    function updateTime() {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      );
    }
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="hidden items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-950 shadow-sm dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 sm:flex">
      <Clock className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" strokeWidth={2.4} />
      <span className="font-mono tracking-tight font-extrabold">
        {mounted && timeStr ? timeStr : '11:13:52 AM'}
      </span>
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <span className="text-[10px] font-extrabold tracking-wide text-emerald-800 dark:text-emerald-400">
        SLST (Kotte)
      </span>
    </div>
  );
}

export function Topbar({ user, pageTitle, dateLabel, onMenu }: TopbarProps) {
  const pathname = usePathname();
  const basePath = isAdminRole(user.role) ? '/admin' : '/officer';
  const breadcrumb = BREADCRUMBS[pathname] ?? { category: 'Pages', title: pageTitle };

  const [dark, setDark] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try {
      window.localStorage.setItem('spid-theme', next ? 'dark' : 'light');
    } catch {
      // Ignore
    }
    setDark(next);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-portal-line bg-white/80 backdrop-blur-md dark:bg-portal-surface/80">
      <div className="flex h-[70px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile hamburger & breadcrumbs */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onMenu}
            aria-label="Open navigation"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-portal-line bg-white text-slate-800 shadow-sm hover:border-primary-300 hover:text-primary-600 dark:bg-portal-surface dark:text-slate-200 lg:hidden"
          >
            <Menu className="h-4 w-4" strokeWidth={2} />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
            <span className="font-bold text-slate-500">Pages</span>
            <span className="text-slate-400 font-bold">/</span>
            <span className="font-bold text-slate-600 dark:text-slate-300">{breadcrumb.category}</span>
            <span className="text-slate-400 font-bold">/</span>
            <span className="font-extrabold text-slate-950 dark:text-white">{breadcrumb.title}</span>
          </nav>
        </div>

        {/* Quick District Hubs navigation */}
        <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-portal-line bg-portal-canvas/80 p-1">
          <Link
            href={`${basePath}/overview/districts/galle`}
            className={cn(
              "px-3 py-1 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1",
              pathname.includes('/districts/galle')
                ? "bg-primary-600 text-white shadow-sm"
                : "text-portal-subtext hover:bg-portal-input hover:text-portal-ink"
            )}
          >
            <MapPin className="h-3 w-3" /> Galle
          </Link>
          <Link
            href={`${basePath}/overview/districts/matara`}
            className={cn(
              "px-3 py-1 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1",
              pathname.includes('/districts/matara')
                ? "bg-primary-600 text-white shadow-sm"
                : "text-portal-subtext hover:bg-portal-input hover:text-portal-ink"
            )}
          >
            <MapPin className="h-3 w-3" /> Matara
          </Link>
          <Link
            href={`${basePath}/overview/districts/hambantota`}
            className={cn(
              "px-3 py-1 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1",
              pathname.includes('/districts/hambantota')
                ? "bg-primary-600 text-white shadow-sm"
                : "text-portal-subtext hover:bg-portal-input hover:text-portal-ink"
            )}
          >
            <MapPin className="h-3 w-3" /> Hambantota
          </Link>
        </div>

        {/* Right: Live clock pill, notifications, dark toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          <LiveClock />

          {/* Notifications bell */}
          <button
            type="button"
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-portal-line bg-white text-slate-800 shadow-sm transition-all hover:text-black dark:bg-portal-surface dark:text-slate-200"
          >
            <Bell className="h-4 w-4" strokeWidth={2.2} />
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-danger-500 text-[9px] font-extrabold text-white shadow-sm">
              2
            </span>
          </button>

          {/* Dark / Light Mode Crescent Moon Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-portal-line bg-white text-slate-800 shadow-sm transition-all hover:text-black dark:bg-portal-surface dark:text-slate-200"
          >
            {mounted && dark ? (
              <Sun className="h-4 w-4 text-amber-500" strokeWidth={2} />
            ) : (
              <Moon className="h-4 w-4 text-slate-800 dark:text-slate-200" strokeWidth={2.2} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
