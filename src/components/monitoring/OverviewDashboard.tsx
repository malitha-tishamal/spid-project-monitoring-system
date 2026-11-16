'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle, ArrowRight, Camera, CheckCircle2, ChevronRight,
  Clock3, Database, FolderKanban, HardHat, Landmark, RefreshCw,
  ShieldCheck, UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { StatCard } from '@/components/ui/StatCard';
import { BudgetChart } from '@/components/portal/BudgetChart';
import { StatusDonut } from '@/components/portal/StatusDonut';
import { Avatar } from '@/components/portal/Avatar';
import { DistrictCommandCards } from '@/components/monitoring/DistrictCommandCards';
import { updateDistrictCover } from '@/lib/monitoring/actions';
import {
  STATUS_META, type OverviewSummary, type Project, type ProjectStatus,
} from '@/lib/monitoring/types';
import { formatLkr, formatNumber, relativeTime } from '@/lib/monitoring/format';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils';

const POLL_MS = 60_000;

function useSummary(initial: OverviewSummary | null, basePath: string) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(initial ? new Date() : null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async (silent = true) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${basePath}/api/monitoring/overview`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setUpdatedAt(new Date());
      setError(null);
    } catch {
      setError('Could not refresh overview data.');
    } finally {
      setLoading(false);
    }
  }, [basePath]);

  useEffect(() => {
    timer.current = setInterval(() => void refresh(true), POLL_MS);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [refresh]);

  return { data, loading, error, updatedAt, refresh };
}

function CardState({ loading, error, onRetry, children }: {
  loading: boolean; error: string | null; onRetry: () => void; children: React.ReactNode;
}) {
  if (loading && !error) {
    return <div className="space-y-3 p-5" aria-busy="true">
      <div className="h-4 w-1/3 animate-pulse rounded bg-portal-input" />
      <div className="h-24 animate-pulse rounded-xl bg-portal-input" />
    </div>;
  }
  if (error) {
    return <div className="flex flex-col items-center gap-2 p-8 text-center">
      <p className="text-xs font-semibold text-danger-600">{error}</p>
      <button type="button" onClick={onRetry}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line px-3 text-[11px] font-semibold text-portal-subtext hover:bg-portal-input">
        <RefreshCw className="h-3 w-3" /> Retry
      </button>
    </div>;
  }
  return <>{children}</>;
}

export function OverviewDashboard({
  initial, user, basePath,
}: { initial: OverviewSummary | null; user: SessionUser; basePath: string }) {
  const router = useRouter();
  const { data, loading, error, updatedAt, refresh } = useSummary(initial, basePath);
  const [coverTarget, setCoverTarget] = useState<{ id: string; name: string } | null>(null);
  const [progressTarget, setProgressTarget] = useState<Project | null>(null);

  const canEditCover = isAdminRole(user.role);
  const canSeeAllDistricts = user.role === 'provincial_director';

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-portal-input" />
        <CardState loading={loading} error={error} onRetry={() => void refresh(false)}>
          <p className="text-sm text-portal-subtext">No overview data available.</p>
        </CardState>
      </div>
    );
  }

  const { kpis } = data;
  const districtPath = (slug: string) => `${basePath}/overview/districts/${slug}`;
  const projectPath = (id: string) => `${basePath}/overview/projects/${id}`;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-portal-ink sm:text-[28px]">
            Provincial Overview
          </h1>
          <p className="mt-1 max-w-[620px] text-xs leading-relaxed text-portal-subtext sm:text-[13px]">
            Consolidated monitoring of irrigation projects, field operations and digital assets across{' '}
            {data.districts.map((d) => d.name).join(', ') || 'the province'}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-portal-line bg-white px-3.5 py-1.5 text-xs font-bold text-portal-subtext shadow-sm dark:bg-portal-surface">
            <Clock3 className="h-3.5 w-3.5 text-portal-muted" strokeWidth={2} />
            {data.fiscalYear}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Live · {new Date(data.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Colombo' })}
          </span>
          <button type="button" onClick={() => void refresh(false)} aria-label="Refresh overview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-portal-line bg-white text-portal-subtext transition-colors hover:bg-portal-input dark:bg-portal-surface">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} strokeWidth={2} />
          </button>
        </div>
      </header>

      {/* KPI cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href={`${basePath}/overview/projects?status=all`} className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
          <StatCard label="Total Projects" value={formatNumber(kpis.totalProjects)}
            detail={kpis.newThisQuarter > 0 ? `+${kpis.newThisQuarter} this quarter` : 'Registered projects'}
            delta={`Across ${data.districts.length} districts`} deltaTone="flat"
            icon={<FolderKanban className="h-4 w-4" strokeWidth={1.8} />} accent="primary" />
        </Link>
        <Link href={`${basePath}/overview/projects?status=active`} className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
          <StatCard label="Active Construction" value={formatNumber(kpis.activeProjects)}
            detail={kpis.activeByDistrict.map((d) => `${d.count} ${d.shortCode}`).join(' · ') || 'No active works'}
            delta={`${kpis.activePctOfPipeline.toFixed(0)}% of pipeline`} deltaTone="flat"
            icon={<HardHat className="h-4 w-4" strokeWidth={1.8} />} accent="secondary" />
        </Link>
        <Link href={`${basePath}/overview/districts`} className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
          <StatCard label="Budget Utilisation" value={kpis.budgetUtilisedPct.toFixed(1)} unit="%"
            detail={`${formatLkr(kpis.budgetUtilisedAmount)} of ${formatLkr(kpis.budgetAllocatedAmount)}`}
            delta={kpis.budgetDeltaPct !== null ? `${kpis.budgetDeltaPct >= 0 ? '+' : ''}${kpis.budgetDeltaPct.toFixed(1)}% MoM` : 'No data yet'}
            icon={<Landmark className="h-4 w-4" strokeWidth={1.8} />} accent="tertiary" />
        </Link>
        <Link href={`${basePath}/overview/projects`} className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
          <StatCard label="Digital Assets" value={formatNumber(kpis.digitalAssets)}
            detail={`${formatNumber(kpis.assetsAddedThisMonth)} added this month`}
            delta={`${kpis.assetsVerifiedPct.toFixed(0)}% verified`} deltaTone="flat"
            icon={<Database className="h-4 w-4" strokeWidth={1.8} />} accent="neutral" />
        </Link>
      </section>

      {/* District Command Hubs (3 Cards matching user reference image, created by PD) */}
      <DistrictCommandCards user={user} basePath={basePath} />

      {/* Charts */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Budget Allocation vs Utilisation" subtitle={`${data.fiscalYear} · by district`} className="xl:col-span-2">
          <BudgetChart
            data={data.budgetByDistrict.map((d) => ({
              district: d.name,
              allocated: d.allocated / 1e9,
              utilised: d.utilised / 1e9,
            }))}
          />
        </Panel>
        <Panel title="Project Status" subtitle={`${formatNumber(kpis.totalProjects)} registered projects`}>
          <StatusDonut
            data={data.statusBreakdown.map((s) => ({
              label: STATUS_META[s.status]?.label ?? s.status,
              value: s.count,
              color: STATUS_META[s.status]?.color ?? '#94A3B8',
            }))}
          />
        </Panel>
      </section>

      {/* District hubs */}
      <section>
        <div className="mb-3">
          <h2 className="font-heading text-[15px] font-semibold text-portal-ink">District Command Hubs</h2>
          <p className="mt-0.5 text-[10.5px] text-neutral-500">Divisional Engineering Office performance for the current quarter.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {data.districts.map((hub) => {
            const clickable = canSeeAllDistricts || user.role === 'provincial_director' || hub.name === user.district;
            const inner = (
              <article
                className={cn('card-modern overflow-hidden transition-all', clickable && 'cursor-pointer hover:shadow-lift hover:-translate-y-0.5')}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-primary-100">
                  {hub.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={hub.coverImageUrl}
                      alt={`${hub.name} district`} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-500 to-indigo-700">
                      <span className="font-heading text-5xl font-extrabold text-white/90">{hub.name.charAt(0)}</span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                    <p className="font-heading text-lg font-bold leading-tight">{hub.name}</p>
                    <p className="text-[10.5px] font-semibold text-white/80">{hub.deoName ? `DEO · ${hub.deoName}` : 'District office'}</p>
                    <p className="mt-1 font-mono text-sm font-bold">{hub.progressPct.toFixed(0)}%</p>
                  </div>
                  {canEditCover && (
                    <button type="button" aria-label={`Change ${hub.name} cover photo`}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setCoverTarget({ id: hub.id, name: hub.name }); }}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition-colors hover:bg-black/70">
                      <Camera className="h-4 w-4" strokeWidth={2} />
                    </button>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-portal-subtext">
                    <span>Budget utilisation</span>
                    <span className="rounded-full bg-portal-canvas px-2.5 py-0.5 text-[10px] font-bold text-portal-ink">
                      {hub.activeCount} active / {hub.projectCount}
                    </span>
                  </div>
                  <ProgressBar value={hub.budgetUtilisedPct}
                    tone={hub.budgetUtilisedPct >= 70 ? 'secondary' : hub.budgetUtilisedPct >= 50 ? 'primary' : 'warning'}
                    className="mt-2.5" label={`${hub.name} budget utilisation`} />
                  <div className="mt-4 flex items-start gap-2.5 border-t border-portal-line pt-3">
                    <AlertTriangle className={cn('mt-0.5 h-3.5 w-3.5 shrink-0',
                      hub.alert.kind === 'none' ? 'text-emerald-500' : 'text-amber-600 dark:text-amber-400')} strokeWidth={2} />
                    <p className="text-xs leading-relaxed text-portal-subtext">{hub.alert.text}</p>
                  </div>
                </div>
              </article>
            );
            return clickable ? (
              <Link key={hub.id} href={districtPath(hub.slug)} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
                {inner}
              </Link>
            ) : <div key={hub.id} className="opacity-70">{inner}</div>;
          })}
        </div>
      </section>

      {/* Projects + side column */}
      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <Panel title="Ongoing Projects" subtitle="Highest-value works under provincial supervision"
          className="xl:col-span-2" bodyClassName="p-0"
          action={<Badge tone="primary" dot={false}>{data.ongoingProjects.length} of {formatNumber(data.ongoingTotal)}</Badge>}>
          {data.ongoingProjects.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-portal-subtext">No projects registered yet.</p>
          ) : (
            <ul className="divide-y divide-portal-line">
              {data.ongoingProjects.map((p) => (
                <li key={p.id}>
                  <div className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-portal-canvas/50 sm:px-5"
                    onClick={() => router.push(projectPath(p.id))}
                    onKeyDown={(e) => { if (e.key === 'Enter') router.push(projectPath(p.id)); }}
                    role="link" tabIndex={0}>
                    <span className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-portal-input">
                      {p.coverPhotoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.coverPhotoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[9px] font-bold text-portal-muted">{p.districtShortCode}</span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[12px] font-bold text-portal-ink">{p.name}</p>
                        <Badge tone="info" dot={false}>{p.code}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[10.5px] text-portal-subtext">
                        {p.districtName} · {formatLkr(p.budgetAllocated)} · {p.engineer ?? 'Unassigned'}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-portal-input">
                          <div className="h-full rounded-full bg-primary-500" style={{ width: `${p.physicalProgress}%` }} />
                        </div>
                        <span className="font-mono text-[10px] font-bold text-portal-ink">{p.physicalProgress.toFixed(0)}%</span>
                        <Badge tone={p.status === 'delayed' ? 'danger' : p.status === 'near_completion' ? 'primary' : p.status === 'on_track' ? 'success' : 'info'} dot={false}>
                          {STATUS_META[p.status]?.label ?? p.status}
                        </Badge>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-portal-muted" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-4">
          {(data.pendingApprovals.accounts > 0 || data.pendingApprovals.progressUpdates > 0) && (
            <Link href={`${basePath}/users`} className="group block rounded-2xl border border-amber-300 bg-amber-50/70 p-5 shadow-card transition-all hover:shadow-lift dark:border-amber-800 dark:bg-amber-950/30">
              <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
                  <UserCheck className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-sm font-bold text-portal-ink">Pending approvals</h3>
                    <Badge tone="warning" dot={false}>{data.pendingApprovals.accounts + data.pendingApprovals.progressUpdates}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-portal-subtext">
                    {data.pendingApprovals.accounts > 0 && `${data.pendingApprovals.accounts} account request${data.pendingApprovals.accounts === 1 ? '' : 's'} awaiting review.`}
                    {data.pendingApprovals.accounts > 0 && data.pendingApprovals.progressUpdates > 0 && ' '}
                    {data.pendingApprovals.progressUpdates > 0 && `${data.pendingApprovals.progressUpdates} progress update${data.pendingApprovals.progressUpdates === 1 ? '' : 's'} awaiting review.`}
                  </p>
                  <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 group-hover:text-primary-700">
                    Review requests <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" strokeWidth={2.2} />
                  </span>
                </div>
              </div>
            </Link>
          )}

          <Panel title="Recent Activity" subtitle="Latest portal events" bodyClassName="p-0"
            action={<Link href={`${basePath}/audit-log`} className="text-[10px] font-bold text-primary-600 hover:underline">View all</Link>}>
            {data.recentActivity.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-portal-subtext">No recent activity.</p>
            ) : (
              <ul>
                {data.recentActivity.map((a) => (
                  <li key={a.id} className="border-b border-portal-line px-4 py-3 last:border-b-0">
                    {a.link ? (
                      <Link href={a.link.startsWith('/admin') || a.link.startsWith('/officer') ? a.link : `${basePath}${a.link}`} className="block">
                        <p className="text-[11.5px] font-medium leading-snug text-portal-ink hover:text-primary-700">{a.title}</p>
                      </Link>
                    ) : (
                      <p className="text-[11.5px] font-medium leading-snug text-portal-ink">{a.title}</p>
                    )}
                    <p className="mt-0.5 truncate text-[10px] text-neutral-500">
                      {a.actorName ?? 'System'}{a.projectCode ? ` · ${a.projectCode}` : ''}
                    </p>
                    <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-400">{relativeTime(a.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <section className="rounded-2xl border border-primary-200 bg-primary-50/70 p-4 shadow-card dark:border-primary-800 dark:bg-primary-950/30">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-700" strokeWidth={1.8} />
              <div className="min-w-0">
                <h3 className="font-heading text-[12.5px] font-semibold text-portal-ink">Compliance &amp; Assurance</h3>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <div>
                    <dt className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">Data refresh</dt>
                    <dd className="mt-0.5 text-[10.5px] font-medium text-portal-ink">
                      {updatedAt ? relativeTime(updatedAt.toISOString()) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">Pending reviews</dt>
                    <dd className="mt-0.5 text-[10.5px] font-medium text-portal-ink">{data.pendingApprovals.progressUpdates}</dd>
                  </div>
                </dl>
                <p className="mt-3 border-t border-primary-200/70 pt-2.5 text-[9px] leading-relaxed text-neutral-500 dark:border-primary-800/60">
                  All portal access is logged under the Computer Crimes Act No. 24 of 2007.{' '}
                  <Link href={`${basePath}/audit-log`} className="font-bold text-primary-600 hover:underline">Security Logs</Link>
                </p>
              </div>
            </div>
          </section>
        </div>
      </section>

      {coverTarget ? (
        <DistrictCoverModal
          districtId={coverTarget.id}
          districtName={coverTarget.name}
          onClose={() => setCoverTarget(null)}
          onDone={() => void refresh(false)}
        />
      ) : null}
      {progressTarget ? (
        <ProgressQuickView project={progressTarget} basePath={basePath} onClose={() => setProgressTarget(null)} />
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------ district cover

function DistrictCoverModal({ districtId, districtName, onClose, onDone }: {
  districtId: string; districtName: string; onClose: () => void; onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(f: File | undefined) {
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      toast.error('Use a JPG, PNG or WebP image.'); return;
    }
    if (f.size > 5 * 1024 * 1024) { toast.error('Image must be 5 MB or smaller.'); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function save() {
    if (!file) return;
    setBusy(true);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const result = await updateDistrictCover({
      districtId,
      file: { name: file.name, type: file.type, data },
    });
    setBusy(false);
    if (result.error) { toast.error(result.error); return; }
    toast.success('District photo updated');
    onDone();
    onClose();
  }

  return (
    <ConfirmModal open title={`Change ${districtName} photo`} variant="primary"
      confirmLabel="Save photo" loading={busy} dismissible={!busy}
      onClose={onClose} onConfirm={() => { if (file) void save(); }}
      message={
        <div className="space-y-3">
          <div
            className="flex aspect-video w-full cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-portal-line bg-portal-input text-center transition-colors hover:border-primary-400"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
            role="button" tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter') inputRef.current?.click(); }}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Cover preview" className="h-full w-full rounded-xl object-cover" />
            ) : (
              <div>
                <Camera className="mx-auto h-6 w-6 text-portal-muted" />
                <p className="mt-1 text-[11px] font-semibold text-portal-subtext">Drop a photo or click to browse</p>
                <p className="text-[10px] text-portal-muted">JPG, PNG or WebP · max 5 MB · 16:9</p>
              </div>
            )}
          </div>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={(e) => pick(e.target.files?.[0])} />
        </div>
      } />
  );
}

// --------------------------------------------------------- progress quick view

function ProgressQuickView({ project, basePath, onClose }: {
  project: Project; basePath: string; onClose: () => void;
}) {
  const router = useRouter();
  return (
    <ConfirmModal open title={project.name} variant="primary"
      confirmLabel="Open project" onClose={onClose}
      onConfirm={() => { onClose(); router.push(`${basePath}/overview/projects/${project.id}`); }}
      message={
        <div className="space-y-3 text-left">
          <div className="flex items-center gap-3">
            <span className="h-14 w-20 overflow-hidden rounded-lg bg-portal-input">
              {project.coverPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={project.coverPhotoUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase text-portal-muted">{project.code}</p>
              <p className="text-[12px] font-semibold text-portal-ink">{project.districtName}</p>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] font-semibold text-portal-subtext">
              <span>Physical progress</span><span>{project.physicalProgress.toFixed(0)}%</span>
            </div>
            <ProgressBar value={project.physicalProgress} className="mt-1" label="Progress" />
          </div>
          <p className="text-[11px] text-portal-muted">Last 3 updates and the latest photo are on the project page.</p>
        </div>
      } />
  );
}
