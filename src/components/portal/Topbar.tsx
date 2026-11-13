'use client';

import { Bell, CalendarDays, ChevronDown, Menu, Search } from 'lucide-react';
import { ROLE_LABEL, ROLE_SCOPE } from '@/lib/auth/roles';
import type { SessionUser } from '@/lib/auth/types';
import { initials } from '@/lib/utils';

type TopbarProps = {
  user: SessionUser;
  pageTitle: string;
  dateLabel: string;
  onMenu: () => void;
};

export function Topbar({ user, pageTitle, dateLabel, onMenu }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-portal-line bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open navigation"
          className="flex h-9 w-9 items-center justify-center border border-portal-line text-neutral-500 hover:border-primary-200 hover:text-primary-600 lg:hidden"
        >
          <Menu className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <div className="min-w-0">
          <p className="hidden font-mono text-[8px] uppercase tracking-[0.16em] text-neutral-400 sm:block">
            SPIPMS / {ROLE_SCOPE[user.role]}
          </p>
          <h1 className="truncate font-heading text-[13.5px] font-semibold leading-tight text-portal-ink">
            {pageTitle}
          </h1>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <label className="relative hidden md:block">
            <span className="sr-only">Search projects and digital assets</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              placeholder="Search projects, assets…"
              className="h-9 w-48 border border-portal-line bg-portal-input pl-8 pr-3 text-[11.5px] text-portal-ink outline-none transition-colors placeholder:text-neutral-400 focus:border-tertiary-400 focus:bg-white lg:w-60"
            />
          </label>

          <span className="hidden items-center gap-1.5 border border-portal-line bg-white px-2.5 py-1.5 font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-500 xl:flex">
            <CalendarDays className="h-3 w-3 text-neutral-400" strokeWidth={1.8} />
            {dateLabel}
          </span>

          <button
            type="button"
            aria-label="Notifications — 3 unread"
            className="relative flex h-9 w-9 items-center justify-center border border-portal-line bg-white text-neutral-500 transition-colors hover:border-primary-200 hover:text-primary-600"
          >
            <Bell className="h-4 w-4" strokeWidth={1.8} />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-danger-500 ring-2 ring-white" />
          </button>

          <div className="hidden h-6 w-px bg-portal-line sm:block" />

          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-primary-200 bg-primary-50 font-mono text-[10px] font-semibold text-primary-700">
              {initials(user.fullName)}
            </span>
            <div className="hidden sm:block">
              <p className="max-w-[150px] truncate text-[11.5px] font-medium leading-tight text-portal-ink">
                {user.fullName}
              </p>
              <p className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                {ROLE_LABEL[user.role]}
              </p>
            </div>
            <ChevronDown className="hidden h-3.5 w-3.5 text-neutral-400 sm:block" strokeWidth={1.8} />
          </div>
        </div>
      </div>
    </header>
  );
}
