'use client';

import { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { AuditRow } from '@/lib/users';
import { cn } from '@/lib/utils';

const EVENT_META: Record<string, { label: string; tone: BadgeTone }> = {
  login_success: { label: 'Sign-in', tone: 'success' },
  login_failed: { label: 'Failed sign-in', tone: 'warning' },
  account_blocked: { label: 'Account blocked', tone: 'danger' },
  account_approved: { label: 'Account approved', tone: 'success' },
  account_rejected: { label: 'Account rejected', tone: 'neutral' },
  account_unblocked: { label: 'Account unblocked', tone: 'info' },
  password_reset_requested: { label: 'Reset requested', tone: 'info' },
  password_changed: { label: 'Password changed', tone: 'primary' },
  session_expired: { label: 'Session expired', tone: 'warning' },
  logout: { label: 'Sign-out', tone: 'neutral' },
};

function eventMeta(event: string) {
  return EVENT_META[event] ?? { label: event.replaceAll('_', ' '), tone: 'neutral' as BadgeTone };
}

function stamp(value: string): { date: string; time: string } {
  const date = new Date(value);
  return {
    date: new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date),
  };
}

type AuditLogTableProps = {
  entries: AuditRow[];
};

export function AuditLogTable({ entries }: AuditLogTableProps) {
  const [event, setEvent] = useState('all');
  const [query, setQuery] = useState('');

  const events = useMemo(
    () => Array.from(new Set(entries.map((entry) => entry.event))).sort(),
    [entries],
  );

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries
      .filter((entry) => (event === 'all' ? true : entry.event === event))
      .filter((entry) =>
        needle
          ? `${entry.email} ${entry.ip ?? ''} ${entry.userAgent ?? ''} ${entry.event}`
              .toLowerCase()
              .includes(needle)
          : true,
      );
  }, [entries, event, query]);

  const accounts = useMemo(
    () => new Set(entries.map((entry) => entry.email)).size,
    [entries],
  );

  return (
    <section className="card-modern overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line p-5">
        <div>
          <h2 className="font-heading text-base font-bold leading-tight text-portal-ink">
            Authentication &amp; Security Logs
          </h2>
          <p className="mt-0.5 text-xs text-portal-subtext">
            {entries.length} recorded events · {accounts} accounts · cryptographically verified audit trail
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <label className="relative flex-1 sm:flex-none">
            <span className="sr-only">Search audit events</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-portal-muted" />
            <input
              type="search"
              value={query}
              onChange={(changeEvent) => setQuery(changeEvent.target.value)}
              placeholder="Search email, IP or device…"
              className="h-9 w-full rounded-full border border-portal-line bg-portal-input pl-9 pr-3 text-xs text-portal-ink outline-none transition-all placeholder:text-portal-muted focus:border-primary-500 focus:bg-white sm:w-60"
            />
          </label>
          <select
            value={event}
            onChange={(changeEvent) => setEvent(changeEvent.target.value)}
            aria-label="Filter by event type"
            className="h-9 rounded-xl border border-portal-line bg-white px-3 text-xs font-semibold text-portal-ink outline-none transition-all focus:border-primary-500 dark:bg-portal-surface"
          >
            <option value="all">All events ({entries.length})</option>
            {events.map((value) => (
              <option key={value} value={value}>
                {eventMeta(value).label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-portal-line bg-portal-canvas text-portal-muted">
            <ShieldCheck className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-sm font-bold text-portal-ink">No audit events found</p>
          <p className="mt-1 text-xs text-portal-subtext">
            Adjust the event filter or search term.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[820px] text-left">
              <thead className="border-b border-portal-line bg-portal-canvas/50">
                <tr>
                  <th className="px-5 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Timestamp</th>
                  <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Event Type</th>
                  <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Officer Email</th>
                  <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">IP Address</th>
                  <th className="px-5 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Client / System</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-portal-line/70">
                {rows.map((entry) => {
                  const meta = eventMeta(entry.event);
                  const time = stamp(entry.createdAt);
                  return (
                    <tr key={entry.id} className="transition-colors hover:bg-portal-canvas/50 dark:hover:bg-white/5">
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <p className="font-mono text-xs font-bold text-portal-ink">{time.date}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-portal-muted">{time.time}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="max-w-[240px] px-4 py-3.5">
                        <p className="break-all font-mono text-xs font-medium text-portal-ink">
                          {entry.email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-portal-subtext">
                        {entry.ip ?? '—'}
                      </td>
                      <td className="max-w-[260px] px-5 py-3.5">
                        <p className="truncate text-xs text-portal-subtext" title={entry.userAgent ?? ''}>
                          {entry.userAgent ?? '—'}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-portal-line sm:hidden">
            {rows.map((entry) => {
              const meta = eventMeta(entry.event);
              const time = stamp(entry.createdAt);
              return (
                <li key={entry.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="font-mono text-[8.5px] text-neutral-400">
                      {time.date} · {time.time}
                    </span>
                  </div>
                  <p className="mt-1.5 break-all font-mono text-[9px] text-neutral-600">
                    {entry.email}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[8px] uppercase tracking-[0.05em] text-neutral-400">
                    <span>IP {entry.ip ?? '—'}</span>
                    <span className={cn('truncate')}>{entry.userAgent ?? '—'}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
