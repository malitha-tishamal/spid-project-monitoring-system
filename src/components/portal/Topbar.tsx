'use client';

import { Bell, CalendarDays, Menu, Search } from 'lucide-react';
import { ROLE_LABEL } from '@/lib/auth/roles';
import type { SessionUser } from '@/lib/auth/types';
import { initials } from '@/lib/utils';

type TopbarProps = {
  user: SessionUser;
  pageTitle: string;
  dateLabel: string;
  onMenu: () => void;
};

export function Topbar({ user, pageTitle, dateLabel, onMenu }: TopbarProps) {
  const scope =
    user.role === 'provincial_director' || !user.district
      ? ROLE_LABEL[user.role]
      : `${ROLE_LABEL[user.role]} · ${user.district}`;

  return (
    <header className="sticky top-0 z-30 border-b border-portal-line bg-white/95 backdrop-blur dark:bg-portal-surface/95">
      <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open navigation"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-portal-line text-neutral-500 hover:border-primary-300 hover:text-primary-600 lg:hidden"
        >
          <Menu className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <div className="min-w-0">
          <p className="hidden text-[8px] uppercase tracking-[0.16em] text-neutral-400 sm:block">
            SPID Progress Management System
          </p>
          <h1 className="truncate font-heading text-[14px] font-semibold leading-tight text-portal-ink">
            {pageTitle}
          </h1>
          <p className="truncate text-[9px] leading-tight text-primary-600 md:hidden">
            Hello, {user.fullName} · {scope}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="mr-1 hidden text-right md:block">
            <p className="max-w-[230px] truncate text-[12px] font-semibold leading-tight text-portal-ink">
              Hello, {user.fullName}
            </p>
            <p className="truncate text-[8.5px] uppercase tracking-[0.1em] text-primary-600 dark:text-primary-400">
              {scope}
            </p>
          </div>

          <label className="relative hidden xl:block">
            <span className="sr-only">Search projects and digital assets</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              placeholder="Search projects, assets…"
              className="h-9 w-48 rounded-xl border border-portal-line bg-portal-input pl-8 pr-3 text-[11.5px] text-portal-ink outline-none transition-colors placeholder:text-neutral-400 focus:border-primary-400 focus:bg-white dark:focus:bg-portal-surface lg:w-56"
            />
          </label>

          <span className="hidden items-center gap-1.5 rounded-xl border border-portal-line bg-white px-2.5 py-1.5 text-[8.5px] uppercase tracking-[0.06em] text-neutral-500 xl:flex">
            <CalendarDays className="h-3 w-3 text-neutral-400" strokeWidth={1.8} />
            {dateLabel}
          </span>

          <button
            type="button"
            aria-label="Notifications — 3 unread"
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-portal-line bg-white text-neutral-500 transition-colors hover:border-primary-300 hover:text-primary-600 dark:bg-portal-surface"
          >
            <Bell className="h-4 w-4" strokeWidth={1.8} />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-danger-500 ring-2 ring-white dark:ring-portal-surface" />
          </button>

          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-tertiary-500 font-mono text-[10.5px] font-semibold text-white">
            {initials(user.fullName)}
          </span>
        </div>
      </div>
    </header>
  );
}
