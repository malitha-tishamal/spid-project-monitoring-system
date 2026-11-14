'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Camera, ChevronLeft, ChevronRight, LayoutGrid, List,
  MapPin, PencilLine, Phone, Search, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { updateDistrictCover } from '@/lib/monitoring/actions';
import { formatLkr, formatNumber, formatDate, relativeTime } from '@/lib/monitoring/format';
import { STATUS_META, PROJECT_STATUSES, type District, type Project, type ProjectStatus } from '@/lib/monitoring/types';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 12;

type SortKey = 'progress' | 'budget' | 'updated';

export function DistrictPageClient({ district, user, basePath }: {
  district: District; user: SessionUser; basePath: string;
}) {
  const router = useRouter();
  const canEdit = isAdminRole(user.role) && (user.role === 'provincial_director' || district.name === user.district);

  const [projects, setProjects] = useState<Project[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all');
  const [type, setType] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('updated');
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(0);
  const [coverOpen, setCoverOpen] = useState(false);
  const [stats, setStats] = useState<{ total: number; active: number; delayed: number; allocated: number; utilised: number } | null>(null);

  const projectTypes = useMemo(() => {
    const set = new Set(projects.map((p) => p.projectType).filter(Boolean));
    return Array.from(set) as string[];
  }, [projects]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams({ district: district.id });
      if (status !== 'all') params.set('status', status);
      if (type !== 'all') params.set('type', type);
      if (query.trim()) params.set('q', query.trim());
      params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', String(PAGE_SIZE));
      const res = await fetch(`${basePath}/api/monitoring/projects?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      setProjects(json.projects ?? []);
      setTotal(json.total ?? 0);
      setError(null);
    } catch {
      setError('Could not load projects.');
    } finally {
      setLoading(false);
    }
  }, [basePath, district.id, status, type, query, sort, page]);

  useEffect(() => { void load(); }, [load]);

  // District summary stats.
  useEffect(() => {
    fetch(`${basePath}/api/monitoring/districts/${district.slug}/stats`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => s && setStats(s))
      .catch(() => undefined);
  }, [basePath, district.slug]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-1.5 text-[11px] font-semibold text-portal-muted">
        <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">Pages</Link>
        <span>/</span>
        <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">Overview</Link>
        <span>/</span>
        <span className="text-portal-ink">{district.name}</span>
        <Link href={`${basePath}/dashboard`} className="ml-auto inline-flex items-center gap-1 text-primary-600 hover:underline">
          <ArrowLeft className="h-3 w-3" /> Back to Overview
        </Link>
      </nav>

      {/* Header with cover */}
      <section className="card-modern overflow-hidden">
        <div className="relative h-44 sm:h-56">
          {district.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={district.coverImageUrl} alt={`${district.name} district`} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-500 to-indigo-700">
              <span className="font-heading text-6xl font-extrabold text-white/90">{district.name.charAt(0)}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-end justify-between gap-3 p-5 text-white">
            <div>
              <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">{district.name} District</h1>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-white/85">
                {district.deoName && <span>DEO · {district.deoName}</span>}
                {district.deoPhone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{district.deoPhone}</span>}
              </p>
            </div>
            {canEdit && (
              <div className="flex gap-2">
                <button type="button" onClick={() => setCoverOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-[11px] font-bold text-white backdrop-blur transition-colors hover:bg-white/25">
                  <Camera className="h-3.5 w-3.5" /> Change photo
                </button>
                <Link href={`${basePath}/overview/projects?district=${district.slug}&new=1`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-3.5 text-[11px] font-bold text-white transition-colors hover:bg-primary-700">
                  <PencilLine className="h-3.5 w-3.5" /> Edit district details
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Total projects', stats ? formatNumber(stats.total) : '—'],
            ['Active', stats ? formatNumber(stats.active) : '—'],
            ['Delayed', stats ? formatNumber(stats.delayed) : '—'],
            ['Budget allocated', stats ? formatLkr(stats.allocated) : '—'],
            ['Utilised', stats ? `${((stats.utilised / (stats.allocated || 1)) * 100).toFixed(0)}%` : '—'],
            ['Reports pending', '—'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-portal-line bg-portal-canvas/60 px-3 py-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">{label}</p>
              <p className="mt-0.5 font-heading text-base font-bold text-portal-ink">{value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Filters */}
      <section className="card-modern flex flex-wrap items-center gap-2.5 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-portal-muted" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }}
            placeholder="Search name or code…"
            className="h-10 w-full rounded-xl border border-portal-line bg-portal-input pl-9 pr-3 text-xs font-medium text-portal-ink outline-none focus:border-primary-500" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value as ProjectStatus | 'all'); setPage(0); }}
          className="h-10 rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-semibold text-portal-ink">
          <option value="all">All statuses</option>
          {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
        </select>
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(0); }}
          className="h-10 rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-semibold text-portal-ink">
          <option value="all">All types</option>
          {projectTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}
          className="h-10 rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-semibold text-portal-ink">
          <option value="updated">Last updated</option>
          <option value="progress">Progress</option>
          <option value="budget">Budget</option>
        </select>
        <div className="flex rounded-xl border border-portal-line p-0.5">
          {(['grid', 'table'] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}
              className={cn('flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                view === v ? 'bg-primary-600 text-white' : 'text-portal-subtext hover:bg-portal-input')}>
              {v === 'grid' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </section>

      {/* Project list */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-modern overflow-hidden">
              <div className="aspect-video animate-pulse bg-portal-input" />
              <div className="space-y-2 p-4">
                <div className="h-3.5 w-2/3 animate-pulse rounded bg-portal-input" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-portal-input" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card-modern flex flex-col items-center gap-3 p-10 text-center">
          <p className="text-sm font-semibold text-danger-600">{error}</p>
          <button type="button" onClick={() => void load()}
            className="h-9 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white">Retry</button>
        </div>
      ) : projects.length === 0 ? (
        <div className="card-modern flex flex-col items-center gap-3 p-14 text-center">
          <Users className="h-8 w-8 text-portal-muted" />
          <p className="text-sm font-semibold text-portal-ink">No projects in this district yet</p>
          {canEdit && (
            <Link href={`${basePath}/overview/projects?district=${district.slug}&new=1`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white">
              Register project
            </Link>
          )}
        </div>
      ) : view === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => <ProjectCard key={p.id} project={p} basePath={basePath} />)}
        </div>
      ) : (
        <div className="card-modern overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="border-b border-portal-line bg-portal-canvas/50">
              <tr>
                {['Project', 'Contractor', 'Budget', 'Progress', 'Status', 'Updated'].map((h) => (
                  <th key={h} className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-portal-muted">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-portal-line/70">
              {projects.map((p) => (
                <tr key={p.id} className="cursor-pointer transition-colors hover:bg-portal-canvas/50"
                  onClick={() => router.push(`${basePath}/overview/projects/${p.id}`)}>
                  <td className="px-4 py-3.5">
                    <p className="text-[12px] font-bold text-portal-ink">{p.name}</p>
                    <p className="font-mono text-[9px] font-bold uppercase text-portal-muted">{p.code} · {p.photoCount}/20 photos</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-portal-subtext">{p.contractor ?? '—'}</td>
                  <td className="px-4 py-3.5 font-mono text-xs font-bold text-portal-ink">{formatLkr(p.budgetAllocated)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-portal-input">
                        <div className="h-full bg-primary-500" style={{ width: `${p.physicalProgress}%` }} />
                      </div>
                      <span className="font-mono text-[10px] font-bold">{p.physicalProgress.toFixed(0)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={p.status === 'delayed' ? 'danger' : p.status === 'near_completion' ? 'primary' : p.status === 'on_track' ? 'success' : 'info'} dot={false}>
                      {STATUS_META[p.status]?.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-[10.5px] text-portal-subtext">{relativeTime(p.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-portal-line bg-white disabled:opacity-40 dark:bg-portal-surface">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold text-portal-subtext">{page + 1} / {pages}</span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-portal-line bg-white disabled:opacity-40 dark:bg-portal-surface">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {coverOpen && (
        <DistrictCoverInline district={district} onClose={() => setCoverOpen(false)} />
      )}
    </div>
  );
}

function ProjectCard({ project, basePath }: { project: Project; basePath: string }) {
  const router = useRouter();
  return (
    <article className="card-modern cursor-pointer overflow-hidden transition-all hover:shadow-lift hover:-translate-y-0.5"
      onClick={() => router.push(`${basePath}/overview/projects/${project.id}`)}
      role="link" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') router.push(`${basePath}/overview/projects/${project.id}`); }}>
      <div className="relative aspect-video w-full overflow-hidden bg-portal-input">
        {project.coverPhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={project.coverPhotoUrl} alt={project.name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-100 to-indigo-100 dark:from-primary-950/40 dark:to-indigo-950/40">
            <MapPin className="h-8 w-8 text-primary-300" />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white backdrop-blur">
          {project.code}
        </span>
      </div>
      <div className="p-4">
        <h3 className="font-heading text-[13px] font-bold leading-snug text-portal-ink">{project.name}</h3>
        <p className="mt-1 text-[10.5px] text-portal-subtext">
          {project.contractor ?? 'Contractor TBD'} · {formatLkr(project.budgetAllocated)}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <ProgressBar value={project.physicalProgress} className="flex-1" label="Progress" />
          <span className="font-mono text-[10px] font-bold text-portal-ink">{project.physicalProgress.toFixed(0)}%</span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Badge tone={project.status === 'delayed' ? 'danger' : project.status === 'near_completion' ? 'primary' : project.status === 'on_track' ? 'success' : 'info'} dot={false}>
            {STATUS_META[project.status]?.label}
          </Badge>
          <span className="text-[9.5px] text-portal-muted">{project.photoCount}/20 photos · {formatDate(project.updatedAt)}</span>
        </div>
      </div>
    </article>
  );
}

function DistrictCoverInline({ district, onClose }: { district: District; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = { current: null as HTMLInputElement | null };
  const ref = (el: HTMLInputElement | null) => { inputRef.current = el; };

  async function save() {
    if (!file) return;
    setBusy(true);
    const data = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
      r.readAsDataURL(file);
    });
    const res = await updateDistrictCover({ districtId: district.id, file: { name: file.name, type: file.type, data } });
    setBusy(false);
    if (res.error) { toast.error(res.error); return; }
    toast.success('District photo updated');
    onClose();
    window.location.reload();
  }

  return (
    <ConfirmModal open title={`Change ${district.name} photo`} variant="primary"
      confirmLabel="Save photo" loading={busy} onClose={onClose}
      onConfirm={() => { if (file) void save(); }}
      message={
        <div className="space-y-3">
          <div className="flex aspect-video w-full cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-portal-line bg-portal-input"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) { setFile(f); setPreview(URL.createObjectURL(f)); } }}
            role="button" tabIndex={0}>
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-full w-full rounded-xl object-cover" />
            ) : (
              <p className="text-[11px] font-semibold text-portal-subtext">Drop or click — JPG/PNG/WebP, max 5 MB</p>
            )}
          </div>
          <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPreview(URL.createObjectURL(f)); } }} />
        </div>
      } />
  );
}
