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
    <section className="border border-portal-line bg-white shadow-card">
      <div className="flex flex-wrap items-center gap-3 border-b border-portal-line px-4 py-3 sm:px-5">
        <div>
          <h2 className="font-heading text-[14px] font-semibold leading-tight text-portal-ink">
            Authentication audit trail
          </h2>
          <p className="mt-0.5 text-[10.5px] text-neutral-500">
            {entries.length} events · {accounts} accounts · newest first
          </p>
        </div>

        <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative flex-1 sm:flex-none">
            <span className="sr-only">Search audit events</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(changeEvent) => setQuery(changeEvent.target.value)}
              placeholder="Search email, IP or device…"
              className="h-8 w-full border border-portal-line bg-portal-input pl-8 pr-3 text-[11px] text-portal-ink outline-none placeholder:text-neutral-400 focus:border-tertiary-400 focus:bg-white sm:w-56"
            />
          </label>
          <select
            value={event}
            onChange={(changeEvent) => setEvent(changeEvent.target.value)}
            aria-label="Filter by event type"
            className="h-8 border border-portal-line bg-white px-2 text-[11px] text-portal-ink outline-none focus:border-tertiary-400"
          >
            <option value="all">All events</option>
            {events.map((value) => (
              <option key={value} value={value}>
                {eventMeta(value).label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
          <span className="flex h-10 w-10 items-center justify-center border border-portal-line bg-portal-input text-neutral-400">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-[12px] font-medium text-portal-ink">No audit events found</p>
          <p className="mt-1 text-[10.5px] text-neutral-500">
            Adjust the event filter or search term.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto sm:block">
            <table className="official-table w-full min-w-[820px]">
              <thead className="bg-portal-input">
                <tr>
                  <th>Timestamp</th>
                  <th>Event</th>
                  <th>Officer</th>
                  <th>IP address</th>
                  <th>Client</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => {
                  const meta = eventMeta(entry.event);
                  const time = stamp(entry.createdAt);
                  return (
                    <tr key={entry.id} className="hover:bg-primary-50/40">
                      <td className="whitespace-nowrap">
                        <p className="font-mono text-[9.5px] text-portal-ink">{time.date}</p>
                        <p className="mt-0.5 font-mono text-[8.5px] text-neutral-400">{time.time}</p>
                      </td>
                      <td>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="max-w-[240px]">
                        <p className="break-all font-mono text-[9px] text-neutral-600">
                          {entry.email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap font-mono text-[9px] text-neutral-600">
                        {entry.ip ?? '—'}
                      </td>
                      <td className="max-w-[260px]">
                        <p className="truncate text-[10px] text-neutral-500" title={entry.userAgent ?? ''}>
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
