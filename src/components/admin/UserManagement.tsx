'use client';

import { useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock3,
  Eye,
  KeyRound,
  PencilLine,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  approveUser,
  deactivateUser,
  deleteUserAccount,
  getAccountDetails,
  reactivateUser,
  rejectUser,
  sendUserPasswordReset,
  unblockUser,
  updateUserAccount,
  type AccountDetails,
  type AdminActionResult,
} from '@/lib/auth/actions';
import { ROLE_LABEL, type Role } from '@/lib/auth/roles';
import { STATUS_LABEL, STATUS_TONE, type AccountStatus } from '@/lib/auth/status';
import type { PortalProfile } from '@/lib/users';
import { messages } from '@/lib/messages';
import { DISTRICTS, isDistrict, type District } from '@/lib/org';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/portal/Avatar';
import { ProvisionAccountModal } from './ProvisionAccountModal';

type Scope = Role;

type TabKey = 'pending' | 'active' | 'blocked' | 'closed';

const TABS: { key: TabKey; label: string; shortLabel: string; match: (status: AccountStatus) => boolean }[] = [
  { key: 'pending', label: 'Pending', shortLabel: 'Pending', match: (status) => status === 'pending' },
  { key: 'active', label: 'Active', shortLabel: 'Active', match: (status) => status === 'active' },
  { key: 'blocked', label: 'Blocked', shortLabel: 'Blocked', match: (status) => status === 'blocked' },
  {
    key: 'closed',
    label: 'Rejected / Deactivated',
    shortLabel: 'Closed',
    match: (status) => status === 'rejected' || status === 'deactivated',
  },
];

type DialogKind = 'approve' | 'reject' | 'deactivate' | 'unblock' | 'reactivate';

type DialogState = { kind: DialogKind; profile: PortalProfile };

type UserManagementProps = {
  profiles: PortalProfile[];
  currentUserId: string;
  currentRole: Role;
  currentDistrict: string;
};

const DIALOG_COPY: Record<DialogKind, { title: string; description: string; confirm: string }> = {
  approve: {
    title: 'Approve account request',
    description: 'The officer will be able to sign in immediately after approval.',
    confirm: 'Approve account',
  },
  reject: {
    title: 'Reject account request',
    description: 'The request will be closed and the officer will not be able to sign in.',
    confirm: 'Reject request',
  },
  deactivate: {
    title: 'Deactivate account',
    description: 'The officer is signed out of the portal and blocked from signing in.',
    confirm: 'Deactivate account',
  },
  unblock: {
    title: 'Unblock account',
    description: 'Failed sign-in attempts are reset and the officer can sign in again.',
    confirm: 'Unblock account',
  },
  reactivate: {
    title: 'Reactivate account',
    description: 'Portal access is restored with the existing role and district.',
    confirm: 'Reactivate account',
  },
};

function when(value: string | null, withTime = false): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }).format(new Date(value));
}

const SCOPE_SLUG: Record<Scope, string> = {
  provincial_director: 'provincial-director',
  admin: 'administrator',
  technical_officer: 'technical-officer',
};
const SLUG_SCOPE: Record<string, Scope> = {
  'provincial-director': 'provincial_director',
  administrator: 'admin',
  'technical-officer': 'technical_officer',
};
const STATUS_SLUG: Record<TabKey, string> = {
  pending: 'pending',
  active: 'active',
  blocked: 'blocked',
  closed: 'closed',
};
const SLUG_STATUS: Record<string, TabKey> = {
  pending: 'pending',
  active: 'active',
  blocked: 'blocked',
  closed: 'closed',
};

/** Hash format: #<role-slug>/<status-slug> e.g. #administrator/active */
function parseHash(): { scope?: Scope; status?: TabKey } {
  if (typeof window === 'undefined') return {};
  const raw = window.location.hash.replace(/^#/, '');
  const [scopePart, statusPart] = raw.split('/');
  return {
    scope: SLUG_SCOPE[scopePart],
    status: SLUG_STATUS[statusPart],
  };
}

function buildHash(scope: Scope, status: TabKey): string {
  return `#${SCOPE_SLUG[scope]}/${STATUS_SLUG[status]}`;
}

const BUTTON_TONES = {
  default: 'border-portal-line bg-white dark:bg-portal-surface text-portal-subtext hover:text-portal-ink hover:bg-neutral-100',
  primary: 'bg-[#10B981] hover:bg-[#059669] text-white shadow-xs',
  danger: 'border border-[#EF4444] text-[#EF4444] hover:bg-rose-50 dark:hover:bg-rose-950/40',
} as const;

function RowButton({
  onClick,
  disabled,
  title,
  tone = 'default',
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  tone?: keyof typeof BUTTON_TONES;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-all disabled:cursor-not-allowed disabled:opacity-40',
        BUTTON_TONES[tone],
      )}
    >
      {children}
    </button>
  );
}

function IconButton({
  onClick,
  title,
  danger,
  children,
}: {
  onClick: () => void;
  title: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all',
        danger
          ? 'border-portal-line text-portal-subtext hover:border-danger-300 hover:bg-danger-50 hover:text-danger-600 dark:hover:bg-danger-950/40'
          : 'border-portal-line text-portal-subtext hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-950/40',
      )}
    >
      {children}
    </button>
  );
}

export function UserManagement({
  profiles,
  currentUserId,
  currentRole,
  currentDistrict,
}: UserManagementProps) {
  const isPD = currentRole === 'provincial_director';
  const scopes = useMemo<Scope[]>(
    () => (isPD ? ['provincial_director', 'admin', 'technical_officer'] : ['admin', 'technical_officer', 'provincial_director']),
    [isPD],
  );
  const defaultScope: Scope = isPD ? 'provincial_director' : 'admin';

  const [scope, setScope] = useState<Scope>(defaultScope);
  const [tab, setTab] = useState<TabKey>('active');
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [viewTarget, setViewTarget] = useState<PortalProfile | null>(null);
  const [editTarget, setEditTarget] = useState<PortalProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortalProfile | null>(null);
  const [dialogDistrict, setDialogDistrict] = useState<string>(DISTRICTS[0]);
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Initial tab/scope from URL hash, then pick a non-empty default status tab.
  useEffect(() => {
    const hash = parseHash();
    if (hash.scope && scopes.includes(hash.scope)) setScope(hash.scope);
    if (hash.status) setTab(hash.status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scoped = useMemo(
    () =>
      profiles.filter(
        (profile) =>
          profile.role === scope &&
          // District administrators only see their own district's accounts.
          (isPD || scope === 'provincial_director' || profile.district === currentDistrict || profile.role === 'provincial_director'),
      ),
    [profiles, scope, isPD, currentDistrict],
  );

  const counts = useMemo(() => {
    const result: Record<TabKey, number> = { pending: 0, active: 0, blocked: 0, closed: 0 };
    for (const profile of scoped) {
      const bucket = TABS.find((item) => item.match(profile.status));
      if (bucket) result[bucket.key] += 1;
    }
    return result;
  }, [scoped]);

  // Never land on an empty tab: prefer Pending only when there is something
  // the viewer may approve; otherwise Active; otherwise the first non-empty.
  useEffect(() => {
    const hasPending = counts.pending > 0;
    const canApprove = isPD && scope !== 'provincial_director';
    const desired: TabKey = hasPending && canApprove ? 'pending' : counts.active > 0 ? 'active' : tab;
    if (counts[tab] === 0) {
      const fallback =
        desired !== tab && counts[desired] > 0
          ? desired
          : (TABS.find((item) => counts[item.key] > 0)?.key ?? 'active');
      setTab(fallback);
      const hash = buildHash(scope, fallback);
      if (window.location.hash !== hash) {
        window.history.replaceState(null, '', hash);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts, scope]);

  const stats = useMemo(
    () => [
      { label: 'Total accounts', value: scoped.length, icon: Users, tone: 'text-primary-700 bg-primary-50 border-primary-200' },
      { label: 'Active & operational', value: counts.active, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
      { label: 'Pending approval', value: counts.pending, icon: Clock3, tone: 'text-amber-700 bg-amber-50 border-amber-200' },
      { label: 'Blocked / closed', value: counts.blocked + counts.closed, icon: Ban, tone: 'text-danger-700 bg-danger-50 border-danger-200' },
    ],
    [scoped.length, counts],
  );

  const rows = useMemo(() => {
    const matcher = TABS.find((item) => item.key === tab)?.match;
    const needle = query.trim().toLowerCase();
    return scoped
      .filter((profile) => (matcher ? matcher(profile.status) : true))
      .filter((profile) =>
        needle
          ? `${profile.fullName} ${profile.email} ${profile.district} ${profile.designation}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      // The signed-in user's own account is pinned to the top.
      .sort((a, b) => {
        if (a.id === currentUserId) return -1;
        if (b.id === currentUserId) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [scoped, tab, query, currentUserId]);

  const activeAdminCount = useMemo(
    () =>
      profiles.filter(
        (profile) =>
          (profile.role === 'provincial_director' || profile.role === 'admin') &&
          profile.status === 'active',
      ).length,
    [profiles],
  );
  const lastAdminProtected = activeAdminCount <= 1;
  const canAdd = isPD || scope === 'admin';
  const canApproveReject = isPD && scope !== 'provincial_director';

  // Permission matrix (mirrors the backend enforcement in actions.ts).
  function canModify(profile: PortalProfile): boolean {
    if (profile.id === currentUserId) return false;
    if (isPD) return true;
    if (currentRole === 'admin') {
      return profile.role !== 'provincial_director' && profile.district === currentDistrict;
    }
    return false;
  }
  function run(action: () => Promise<AdminActionResult>, success: string, userId: string) {
    setBusyId(userId);
    startTransition(async () => {
      const result = await action();
      setBusyId(null);
      if (result?.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      toast.success(success);
      setDialog(null);
      setDeleteTarget(null);
    });
  }

  function openDialog(kind: DialogKind, profile: PortalProfile) {
    setDialogDistrict(profile.district || DISTRICTS[0]);
    setDialog({ kind, profile });
  }

  function sendReset(profile: PortalProfile) {
    run(() => sendUserPasswordReset(profile.id), messages.resetEmailSent, profile.id);
  }

  function confirmDialog() {
    if (!dialog) return;
    const { kind, profile } = dialog;
    if (kind === 'approve') {
      run(
        () =>
          approveUser({
            userId: profile.id,
            role: profile.role,
            district: dialogDistrict,
          }),
        messages.userApproved,
        profile.id,
      );
    } else if (kind === 'reject') {
      run(() => rejectUser({ userId: profile.id }), messages.userRejected, profile.id);
    } else if (kind === 'deactivate') {
      run(() => deactivateUser(profile.id), messages.userDeactivated, profile.id);
    } else if (kind === 'unblock') {
      run(() => unblockUser(profile.id), messages.userUnblocked, profile.id);
    } else {
      run(() => reactivateUser(profile.id), messages.userReactivated, profile.id);
    }
  }

  function lifecycleButtons(profile: PortalProfile): ReactNode {
    const isSelf = profile.id === currentUserId;
    const isLastAdmin =
      (profile.role === 'provincial_director' || profile.role === 'admin') &&
      profile.status === 'active' &&
      lastAdminProtected;
    const busy = pending && busyId === profile.id;

    if (profile.status === 'pending') {
      if (!canApproveReject || isSelf) return null;
      return (
        <>
          <RowButton tone="primary" onClick={() => openDialog('approve', profile)}>
            <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
            Approve
          </RowButton>
          <RowButton tone="danger" onClick={() => openDialog('reject', profile)}>
            <XCircle className="h-3 w-3" strokeWidth={2} />
            Reject
          </RowButton>
        </>
      );
    }

    if (profile.status === 'active') {
      const showReset = canApproveReject && !isSelf;
      return (
        <>
          {canApproveReject && !isSelf ? (
            <RowButton
              tone="danger"
              onClick={() => openDialog('deactivate', profile)}
              disabled={isLastAdmin}
              title={isLastAdmin ? 'The last active administrator cannot be deactivated' : undefined}
            >
              <UserX className="h-3 w-3" strokeWidth={2} />
              Deactivate
            </RowButton>
          ) : null}
          {showReset ? (
            <RowButton onClick={() => sendReset(profile)} disabled={busy}>
              <KeyRound className="h-3 w-3" strokeWidth={2} />
              Reset
            </RowButton>
          ) : null}
        </>
      );
    }

    if (profile.status === 'blocked') {
      if (!canApproveReject || isSelf) return null;
      return (
        <RowButton tone="primary" onClick={() => openDialog('unblock', profile)}>
          <UserCheck className="h-3 w-3" strokeWidth={2} />
          Unblock
        </RowButton>
      );
    }

    if (profile.status === 'rejected' || profile.status === 'deactivated') {
      if (!canApproveReject || isSelf) return null;
      return (
        <RowButton tone="primary" onClick={() => openDialog('reactivate', profile)}>
          <RotateCcw className="h-3 w-3" strokeWidth={2} />
          Reactivate
        </RowButton>
      );
    }
    return null;
  }

  function actionButtons(profile: PortalProfile): ReactNode {
    const isSelf = profile.id === currentUserId;
    const modifiable = canModify(profile);

    // Own row: "You" badge + view only.
    if (isSelf) {
      return (
        <div className="flex items-center gap-1.5">
          <IconButton onClick={() => setViewTarget(profile)} title="View account details">
            <Eye className="h-3.5 w-3.5" strokeWidth={2} />
          </IconButton>
          <span className="inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-primary-700 dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-300">
            <UserCheck className="h-3 w-3" strokeWidth={2.4} />
            You
          </span>
        </div>
      );
    }

    return (
      <div className="flex flex-nowrap items-center justify-end gap-1.5">
        <IconButton onClick={() => setViewTarget(profile)} title="View account details">
          <Eye className="h-3.5 w-3.5" strokeWidth={2} />
        </IconButton>
        {modifiable ? (
          <>
            <IconButton onClick={() => setEditTarget(profile)} title="Edit account">
              <PencilLine className="h-3.5 w-3.5" strokeWidth={2} />
            </IconButton>
            <IconButton onClick={() => setDeleteTarget(profile)} title="Delete account" danger>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
            </IconButton>
          </>
        ) : null}
        {lifecycleButtons(profile)}
      </div>
    );
  }

  const dialogBusy = pending && dialog !== null;
  const isDanger = dialog?.kind === 'reject' || dialog?.kind === 'deactivate';

  function syncHash(nextScope = scope, nextTab = tab) {
    const hash = buildHash(nextScope, nextTab);
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }

  function selectScope(next: Scope) {
    setScope(next);
    setQuery('');
    syncHash(next, tab);
  }

  function selectTab(next: TabKey) {
    setTab(next);
    syncHash(scope, next);
  }

  const columnTitle = isPD || currentRole === 'admin' ? 'Actions' : 'Actions';

  return (
    <div className="space-y-4">
      {scopes.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Account role">
          {scopes.map((item) => {
            const active = scope === item;
            const pendingInScope = profiles.filter(
              (profile) => profile.role === item && profile.status === 'pending',
            ).length;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectScope(item)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[11.5px] font-medium transition-all',
                  active
                    ? 'border-primary-600 bg-primary-600 text-white shadow-glow'
                    : 'border-portal-line bg-white text-neutral-600 hover:border-primary-300 hover:text-primary-700',
                )}
              >
                {ROLE_LABEL[item]}
                {pendingInScope > 0 ? (
                  <span
                    className={cn(
                      'inline-flex min-w-[18px] justify-center rounded-full px-1 text-[9px] font-semibold leading-[16px]',
                      active ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-700',
                    )}
                  >
                    {pendingInScope}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="card-modern flex items-center gap-3.5 p-4 transition-all hover:shadow-lift"
            >
              <span
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm',
                  stat.tone,
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                  {stat.label}
                </p>
                <p className="font-heading text-2xl font-bold leading-tight text-portal-ink">
                  {stat.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="card-modern overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line p-5">
          <div>
            <h2 className="font-heading text-base font-bold leading-tight text-portal-ink">
              {ROLE_LABEL[scope]} Directory
            </h2>
            <p className="mt-0.5 text-xs text-portal-subtext">
              {scoped.length} portal accounts · verified administrative records
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <label className="relative flex-1 sm:flex-none">
              <span className="sr-only">Search accounts</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-portal-muted" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, email, district…"
                className="h-10 w-full rounded-full border border-portal-line bg-portal-input pl-9 pr-4 text-xs font-medium text-portal-ink outline-none transition-all placeholder:text-portal-muted focus:border-primary-500 focus:bg-white sm:w-64"
              />
            </label>
            <Link
              href="/admin/audit-log"
              className="hidden h-10 shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-[11px] font-bold text-emerald-700 transition-colors hover:border-emerald-300 sm:inline-flex dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Security Audit: Active
            </Link>
            {canAdd ? (
              <button
                type="button"
                onClick={() => setProvisionOpen(true)}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white shadow-glow transition-all hover:bg-primary-700"
              >
                <UserPlus className="h-4 w-4" strokeWidth={2} />
                Register New {ROLE_LABEL[scope]}
              </button>
            ) : null}
          </div>
        </div>

        {/* Filter Pill Tabs matching Screenshot 1 */}
        <div className="flex flex-wrap items-center gap-2 border-b border-portal-line bg-portal-canvas/40 px-5 py-3" role="tablist" aria-label="Account status">
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(item.key)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition-all',
                  active
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'border border-portal-line bg-white text-portal-subtext hover:bg-neutral-100 dark:bg-portal-surface',
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    'inline-flex min-w-[20px] justify-center rounded-full px-1.5 text-[10px] font-extrabold leading-[16px]',
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-portal-input text-portal-muted',
                  )}
                >
                  {counts[item.key]}
                </span>
              </button>
            );
          })}
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-portal-line bg-portal-input text-neutral-400">
              <UserCheck className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <p className="mt-3 text-[12px] font-medium text-portal-ink">
              {query ? 'No accounts match this search' : 'Nothing in this queue'}
            </p>
            <p className="mt-1 max-w-[320px] text-[10.5px] leading-relaxed text-neutral-500">
              {query
                ? 'Try a different name, email address or district.'
                : canAdd
                  ? `Accounts appear here as requests are submitted — or register a new ${ROLE_LABEL[scope]} above.`
                  : 'Accounts appear here as requests are submitted and access changes.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[940px] text-left">
                <thead className="border-b border-portal-line bg-portal-canvas/50">
                  <tr>
                    <th className="px-5 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Officer</th>
                    <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Designation / Section</th>
                    <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Contact</th>
                    <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Status</th>
                    <th className="px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">Last Sign-in</th>
                    <th className="px-5 py-3.5 text-right text-[10.5px] font-bold uppercase tracking-[0.08em] text-portal-muted">{columnTitle}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-portal-line/70">
                  {rows.map((profile) => {
                    const isSelf = profile.id === currentUserId;
                    const isLastAdmin =
                      (profile.role === 'provincial_director' || profile.role === 'admin') &&
                      profile.status === 'active' &&
                      lastAdminProtected;
                    return (
                      <tr
                        key={profile.id}
                        className={cn(
                          'transition-colors hover:bg-portal-canvas/50 dark:hover:bg-white/5',
                          isSelf && 'bg-primary-50/60 dark:bg-primary-950/20',
                        )}
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={profile.fullName} url={profile.avatarUrl} size={36} />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-bold text-portal-ink">{profile.fullName}</p>
                                {isSelf ? (
                                  <Badge tone="primary" dot={false}>
                                    You
                                  </Badge>
                                ) : null}
                                {isLastAdmin && !isSelf ? (
                                  <Badge tone="warning" dot={false}>
                                    Last admin
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="mt-0.5 break-all font-mono text-[9px] font-medium text-portal-muted">
                                {profile.email}
                                {profile.emailVerified ? ' · verified' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-block rounded-full border border-indigo-100 bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300">
                            {profile.district ? `${profile.district} Section` : 'Provincial Unit'}
                          </span>
                          <p className="mt-1 text-xs text-portal-subtext">
                            {profile.designation || 'Technical Officer'}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-xs font-medium text-portal-subtext">
                          {profile.phone || '—'}
                        </td>
                        <td className="px-4 py-4">
                          <Badge tone={STATUS_TONE[profile.status]}>
                            {STATUS_LABEL[profile.status]}
                          </Badge>
                          {profile.status === 'blocked' ? (
                            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.05em] text-danger-700">
                              {profile.failedAttempts} failed · {when(profile.blockedAt)}
                            </p>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-xs text-portal-subtext">
                          {when(profile.lastLoginAt, true)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-nowrap items-center justify-end gap-1.5">
                            {actionButtons(profile)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-portal-line lg:hidden">
              {rows.map((profile) => {
                const isSelf = profile.id === currentUserId;
                return (
                <li
                  key={profile.id}
                  className={cn('px-4 py-3.5', isSelf && 'bg-primary-50/60 dark:bg-primary-950/20')}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[12px] font-medium text-portal-ink">{profile.fullName}</p>
                        {isSelf ? (
                          <Badge tone="primary" dot={false}>
                            You
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 break-all font-mono text-[8.5px] text-neutral-400">
                        {profile.email}
                      </p>
                    </div>
                    <Badge tone={STATUS_TONE[profile.status]}>
                      {STATUS_LABEL[profile.status]}
                    </Badge>
                  </div>

                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                    <div>
                      <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                        District
                      </dt>
                      <dd className="text-[10.5px] text-neutral-600">
                        {profile.role === 'provincial_director'
                          ? 'Province-wide'
                          : profile.district || 'Unassigned'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                        Contact
                      </dt>
                      <dd className="text-[10.5px] text-neutral-600">{profile.phone || '—'}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                        Last sign-in
                      </dt>
                      <dd className="text-[10.5px] text-neutral-600">{when(profile.lastLoginAt)}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                        Registered
                      </dt>
                      <dd className="text-[10.5px] text-neutral-600">{when(profile.createdAt)}</dd>
                    </div>
                  </dl>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {actionButtons(profile)}
                  </div>
                </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <p className="flex items-start gap-2 text-[10px] leading-relaxed text-neutral-500">
        <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-[#b45309]" strokeWidth={1.8} />
        Provincial Directors can edit and delete any account. Administrators can edit and delete
        Administrator and Technical Officer accounts in their district. Technical Officers have
        view-only access. Every change is written to the audit trail.
      </p>

      <Modal
        open={dialog !== null}
        title={dialog ? DIALOG_COPY[dialog.kind].title : ''}
        description={dialog ? DIALOG_COPY[dialog.kind].description : undefined}
        tone={isDanger ? 'danger' : 'primary'}
        onClose={() => setDialog(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="h-8 rounded-lg border border-portal-line bg-white px-3 text-[11px] text-neutral-600 transition-colors hover:border-neutral-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDialog}
              disabled={dialogBusy}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-medium text-white transition-colors disabled:cursor-wait disabled:opacity-60',
                isDanger ? 'bg-danger-600 hover:bg-danger-700' : 'bg-primary-700 hover:bg-primary-800',
              )}
            >
              {dialogBusy ? (
                <span className="h-3 w-3 animate-spin rounded-full border border-white/40 border-t-white" />
              ) : null}
              {dialog ? DIALOG_COPY[dialog.kind].confirm : 'Confirm'}
            </button>
          </>
        }
      >
        {dialog ? (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-portal-line bg-portal-input px-3.5 py-2.5">
              <p className="text-[11.5px] font-medium text-portal-ink">{dialog.profile.fullName}</p>
              <p className="mt-0.5 break-all font-mono text-[8.5px] text-neutral-500">
                {dialog.profile.email}
              </p>
            </div>

            {dialog.kind === 'approve' ? (
              <label className="block">
                <span className="field-label">District office</span>
                <select
                  value={dialogDistrict}
                  onChange={(event) => setDialogDistrict(event.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-portal-line bg-white px-2.5 text-[11.5px] text-portal-ink outline-none focus:border-tertiary-400"
                >
                  {DISTRICTS.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </select>
                <span className="mt-1.5 block text-[10px] leading-relaxed text-neutral-500">
                  Approving as {ROLE_LABEL[dialog.profile.role]} ·{' '}
                  {dialog.profile.role === 'provincial_director'
                    ? 'province-wide'
                    : dialogDistrict}
                  .
                </span>
              </label>
            ) : null}

            {dialog.kind === 'reject' ? (
              <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-danger-700">
                This officer will need a new request, or manual reactivation, before they can access
                the portal.
              </p>
            ) : null}

            {dialog.kind === 'unblock' ? (
              <p className="rounded-lg border border-portal-line bg-white px-3 py-2.5 text-[10.5px] leading-relaxed text-neutral-600">
                {dialog.profile.failedAttempts} failed attempts recorded
                {dialog.profile.blockedAt
                  ? ` · blocked ${when(dialog.profile.blockedAt, true)}`
                  : ''}
              </p>
            ) : null}

            {dialog.kind === 'reactivate' ? (
              <p className="text-[10.5px] leading-relaxed text-neutral-500">
                The officer regains {ROLE_LABEL[dialog.profile.role]} access in{' '}
                {dialog.profile.district || 'their district'}.
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      {viewTarget ? (
        <ViewAccountModal
          profile={viewTarget}
          isSelf={viewTarget.id === currentUserId}
          onClose={() => setViewTarget(null)}
          onEdit={(p) => {
            setViewTarget(null);
            setEditTarget(p);
          }}
          onDelete={(p) => {
            setViewTarget(null);
            setDeleteTarget(p);
          }}
        />
      ) : null}

      {editTarget ? (
        <EditAccountModal
          key={editTarget.id}
          profile={editTarget}
          isPD={isPD}
          onClose={() => setEditTarget(null)}
        />
      ) : null}

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete this account?"
        variant="danger"
        confirmLabel={pending && deleteTarget ? 'Deleting…' : 'Yes, Delete'}
        loading={pending && deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          run(() => deleteUserAccount(deleteTarget.id), 'Account deleted', deleteTarget.id);
        }}
        message={
          deleteTarget ? (
            <div className="space-y-2">
              <p className="text-[12px] leading-relaxed text-neutral-600">
                <span className="font-semibold text-portal-ink">{deleteTarget.fullName}</span>
                {' · '}
                {ROLE_LABEL[deleteTarget.role]}
                {' · '}
                <span className="font-mono text-[11px]">{deleteTarget.email}</span>
              </p>
              <p className="text-[11px] leading-relaxed text-neutral-500">
                This cannot be undone. Their audit history will be kept.
              </p>
            </div>
          ) : null
        }
      />

      <ProvisionAccountModal
        open={provisionOpen}
        scope={scope}
        fixedDistrict={!isPD && isDistrict(currentDistrict) ? currentDistrict : undefined}
        onClose={() => setProvisionOpen(false)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// View modal
// ---------------------------------------------------------------------------

function ViewAccountModal({
  profile,
  isSelf,
  onClose,
  onEdit,
  onDelete,
}: {
  profile: PortalProfile;
  isSelf: boolean;
  onClose: () => void;
  onEdit: (profile: PortalProfile) => void;
  onDelete: (profile: PortalProfile) => void;
}) {
  const [details, setDetails] = useState<AccountDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAccountDetails(profile.id).then((result) => {
      if (cancelled) return;
      if (result.error || !result.details) {
        setError(result.error ?? messages.actionFailed);
        return;
      }
      setDetails(result.details);
    });
    return () => {
      cancelled = true;
    };
  }, [profile.id]);

  const p = details?.profile;
  const rows: [string, string][] = p
    ? [
        ['Official email', p.email + (p.emailVerified ? ' · verified' : '')],
        ['Mobile number', p.phone || '—'],
        ['Designation', p.designation || '—'],
        ['Section / district', p.district ? `${p.district} Section` : 'Provincial Unit'],
        ['Account created', when(p.createdAt, true)],
        ['Approved by', p.approvedByName ?? '—'],
        ['Approved on', when(p.approvedAt, true)],
        ['Last sign-in', when(p.lastLoginAt, true)],
        ['Last update', when(p.updatedAt, true)],
      ]
    : [];

  return (
    <Modal
      open
      title="Account details"
      description="Read-only view of this portal account."
      onClose={onClose}
      footer={
        <>
          {isSelf ? (
            <Link
              href={ROLE_HOME_LINK(profile.role)}
              className="mr-auto inline-flex h-9 items-center rounded-xl border border-primary-200 bg-primary-50 px-4 text-[11.5px] font-semibold text-primary-700 transition-colors hover:bg-primary-100"
            >
              Edit in My Profile
            </Link>
          ) : null}
          {details?.permissions.canEdit ? (
            <button
              type="button"
              onClick={() => onEdit(profile)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-primary-700"
            >
              <PencilLine className="h-3.5 w-3.5" strokeWidth={2} />
              Edit
            </button>
          ) : null}
          {details?.permissions.canDelete ? (
            <button
              type="button"
              onClick={() => onDelete(profile)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-danger-300 px-4 text-[11.5px] font-semibold text-danger-600 transition-colors hover:bg-danger-50"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
              Delete
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl border border-portal-line bg-white px-4 text-[11.5px] font-semibold text-neutral-600 transition-colors hover:bg-portal-input dark:bg-portal-surface"
          >
            Close
          </button>
        </>
      }
    >
      {error ? (
        <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-[11px] text-danger-700" role="alert">
          {error}
        </p>
      ) : !details || !p ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading account details">
          <div className="flex items-center gap-3">
            <span className="h-14 w-14 animate-pulse rounded-full bg-portal-input" />
            <div className="flex-1 space-y-2">
              <span className="block h-3.5 w-32 animate-pulse rounded bg-portal-input" />
              <span className="block h-3 w-20 animate-pulse rounded bg-portal-input" />
            </div>
          </div>
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="block h-3 w-full animate-pulse rounded bg-portal-input" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3.5">
            <Avatar name={p.fullName} url={details.avatarUrl} size={56} />
            <div className="min-w-0">
              <p className="font-heading text-[15px] font-bold text-portal-ink">{p.fullName}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge tone="primary" dot={false}>
                  {ROLE_LABEL[p.role]}
                </Badge>
                <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                {p.emailVerified ? (
                  <Badge tone="success" dot={false}>
                    Email verified
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>

          <dl className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="font-mono text-[8px] font-bold uppercase tracking-[0.1em] text-portal-muted">
                  {label}
                </dt>
                <dd className="mt-0.5 break-words text-[11.5px] font-medium text-portal-ink">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Modal>
  );
}

function ROLE_HOME_LINK(role: Role): string {
  return role === 'technical_officer' ? '/officer/profile' : '/admin/profile';
}

// ---------------------------------------------------------------------------
// Edit modal
// ---------------------------------------------------------------------------

function EditAccountModal({
  profile,
  isPD,
  onClose,
}: {
  profile: PortalProfile;
  isPD: boolean;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [designation, setDesignation] = useState(profile.designation);
  const [district, setDistrict] = useState<District | ''>(
    isDistrict(profile.district) ? profile.district : '',
  );
  const [role, setRole] = useState<Role>(profile.role);
  const [status, setStatus] = useState<'active' | 'blocked'>(
    profile.status === 'blocked' ? 'blocked' : 'active',
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const roleChanged = role !== profile.role;
  const statusChanged = status !== (profile.status === 'blocked' ? 'blocked' : 'active');
  const dirty =
    fullName.trim() !== profile.fullName ||
    email.trim().toLowerCase() !== profile.email.toLowerCase() ||
    phone.trim() !== profile.phone ||
    designation.trim() !== profile.designation ||
    (role !== 'provincial_director' && district !== (isDistrict(profile.district) ? profile.district : '')) ||
    roleChanged ||
    statusChanged;

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 3) next.fullName = 'Enter the full name (3+ characters).';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!/^7\d{8}$/.test(phone.trim())) next.phone = 'Enter the 9-digit mobile number without the leading 0.';
    if (role !== 'provincial_director' && !district) next.district = 'Select a district.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit() {
    if (!validate()) return;
    startTransition(async () => {
      const result = await updateUserAccount({
        userId: profile.id,
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        designation: designation.trim() || undefined,
        district: role === 'provincial_director' ? undefined : (district || undefined),
        role: isPD ? role : undefined,
        status,
      });
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      toast.success('Account updated');
      onClose();
    });
  }

  const inputClass = (invalid?: boolean) =>
    cn(
      'mt-1.5 h-9 w-full rounded-lg border bg-white px-2.5 text-[11.5px] text-portal-ink outline-none focus:border-tertiary-400',
      invalid ? 'border-danger-300 bg-danger-50' : 'border-portal-line',
    );

  return (
    <Modal
      open
      title="Edit account"
      description="Update this official's profile details. Every change is written to the audit trail."
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg border border-portal-line bg-white px-3 text-[11px] text-neutral-600 transition-colors hover:border-neutral-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={pending || !dirty}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-700 px-3 text-[11px] font-medium text-white transition-colors hover:bg-primary-800 disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? (
              <span className="h-3 w-3 animate-spin rounded-full border border-white/40 border-t-white" />
            ) : null}
            Save Changes
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        {roleChanged ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-amber-800">
            You are changing this account&rsquo;s role to {ROLE_LABEL[role]}. The officer&rsquo;s portal access
            and district scope will change immediately.
          </p>
        ) : null}
        {statusChanged && status === 'blocked' ? (
          <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-danger-700">
            This account will be blocked and signed out of the portal.
          </p>
        ) : null}

        <div>
          <label className="field-label" htmlFor="edit-name">
            Full legal name
          </label>
          <input
            id="edit-name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            className={inputClass(Boolean(errors.fullName))}
          />
          {errors.fullName ? <p className="mt-1 text-[10px] text-danger-600">{errors.fullName}</p> : null}
        </div>

        <div>
          <label className="field-label" htmlFor="edit-email">
            Official email
          </label>
          <input
            id="edit-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass(Boolean(errors.email))}
          />
          {errors.email ? <p className="mt-1 text-[10px] text-danger-600">{errors.email}</p> : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="edit-phone">
              Mobile contact
            </label>
            <input
              id="edit-phone"
              value={phone}
              inputMode="numeric"
              onChange={(event) =>
                setPhone(event.target.value.replace(/\D/g, '').slice(0, 9))
              }
              className={inputClass(Boolean(errors.phone))}
            />
            {errors.phone ? <p className="mt-1 text-[10px] text-danger-600">{errors.phone}</p> : null}
          </div>
          <div>
            <label className="field-label" htmlFor="edit-designation">
              Designation
            </label>
            <input
              id="edit-designation"
              value={designation}
              onChange={(event) => setDesignation(event.target.value)}
              className={inputClass()}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="edit-district">
              Section / district
            </label>
            <select
              id="edit-district"
              value={district}
              disabled={role === 'provincial_director'}
              onChange={(event) => setDistrict(event.target.value as District)}
              className={inputClass(Boolean(errors.district))}
            >
              <option value="">Select district…</option>
              {DISTRICTS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {errors.district ? <p className="mt-1 text-[10px] text-danger-600">{errors.district}</p> : null}
          </div>
          <div>
            <label className="field-label" htmlFor="edit-role">
              Role{isPD ? '' : ' (read only)'}
            </label>
            <select
              id="edit-role"
              value={role}
              disabled={!isPD}
              onChange={(event) => {
                const next = event.target.value as Role;
                setRole(next);
                if (next === 'provincial_director') setDistrict('');
              }}
              className={inputClass()}
            >
              {(['provincial_director', 'admin', 'technical_officer'] as Role[]).map((item) => (
                <option key={item} value={item}>
                  {ROLE_LABEL[item]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="edit-status">
            Status
          </label>
          <select
            id="edit-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as 'active' | 'blocked')}
            className={inputClass()}
          >
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </div>
    </Modal>
  );
}
