'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowLeft, Camera, CheckCircle2, Download, FileText, Image as ImageIcon,
  PencilLine, Star, Trash2, UploadCloud, X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Modal } from '@/components/ui/Modal';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/ProgressBar';
import {
  deleteProjectPhoto, reviewProgressUpdate, setCoverPhoto,
  submitProgressUpdate, uploadProjectPhotos,
} from '@/lib/monitoring/actions';
import {
  formatLkr, formatNumber, formatDate, formatDateTime, relativeTime,
} from '@/lib/monitoring/format';
import {
  STATUS_META, PROJECT_STATUSES, type Milestone, type Photo,
  type ProgressUpdate, type Project, type ProjectDocument, type ProjectStatus,
} from '@/lib/monitoring/types';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'history', label: 'Progress history' },
  { key: 'photos', label: 'Photo gallery' },
  { key: 'milestones', label: 'Milestones' },
  { key: 'documents', label: 'Documents' },
  { key: 'activity', label: 'Activity' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const MAX_PHOTOS = 20;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export function ProjectPageClient({ project, user, basePath }: {
  project: Project; user: SessionUser; basePath: string;
}) {
  const [tab, setTab] = useState<TabKey>('overview');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [updates, setUpdates] = useState<ProgressUpdate[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [progressOpen, setProgressOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [deletePhoto, setDeletePhoto] = useState<Photo | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ProgressUpdate | null>(null);

  const canUpload = project.districtId
    ? user.role === 'provincial_director' ||
      (user.role === 'admin' && project.districtName === user.district) ||
      (user.role === 'technical_officer' && project.districtName === user.district)
    : isAdminRole(user.role);
  const canApprove = user.role === 'provincial_director' ||
    (user.role === 'admin' && project.districtName === user.district);

  const load = useCallback(async () => {
    setLoading(true);
    const base = `${basePath}/api/monitoring/projects/${project.id}`;
    const [pRes, uRes, mRes, dRes] = await Promise.all([
      fetch(`${base}/photos`, { cache: 'no-store' }),
      fetch(`${base}/updates`, { cache: 'no-store' }),
      fetch(`${base}/milestones`, { cache: 'no-store' }),
      fetch(`${base}/documents`, { cache: 'no-store' }),
    ]);
    if (pRes.ok) setPhotos((await pRes.json()).photos ?? []);
    if (uRes.ok) setUpdates((await uRes.json()).updates ?? []);
    if (mRes.ok) setMilestones((await mRes.json()).milestones ?? []);
    if (dRes.ok) setDocuments((await dRes.json()).documents ?? []);
    setLoading(false);
  }, [basePath, project.id]);

  useEffect(() => { void load(); }, [load]);

  const pendingUpdates = updates.filter((u) => u.state === 'pending');

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-1.5 text-[11px] font-semibold text-portal-muted">
        <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">Pages</Link>
        <span>/</span>
        <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">Overview</Link>
        <span>/</span>
        <Link href={`${basePath}/overview/districts/${project.districtSlug}`} className="hover:text-primary-600">{project.districtName}</Link>
        <span>/</span>
        <span className="text-portal-ink">{project.code}</span>
        <Link href={`${basePath}/overview/districts/${project.districtSlug}`} className="ml-auto inline-flex items-center gap-1 text-primary-600 hover:underline">
          <ArrowLeft className="h-3 w-3" /> Back
        </Link>
      </nav>

      {/* Header */}
      <section className="card-modern overflow-hidden">
        <div className="relative h-40 sm:h-52">
          {project.coverPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.coverPhotoUrl} alt={project.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-500 to-indigo-700">
              <span className="font-heading text-5xl font-extrabold text-white/90">{project.code.slice(0, 3)}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-end justify-between gap-3 p-5 text-white">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/75">{project.code} · {project.districtName}</p>
              <h1 className="mt-1 font-heading text-xl font-extrabold sm:text-2xl">{project.name}</h1>
              <p className="mt-1 text-[11.5px] font-semibold text-white/85">
                {project.contractor ?? 'Contractor TBD'} · {project.engineer ?? 'Unassigned'}
              </p>
            </div>
            <Badge tone={project.status === 'delayed' ? 'danger' : project.status === 'near_completion' ? 'primary' : project.status === 'on_track' ? 'success' : 'info'} dot={false}>
              {STATUS_META[project.status]?.label}
            </Badge>
          </div>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-4">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">Overall progress</p>
            <div className="mt-1.5 flex items-center gap-2">
              <ProgressBar value={project.physicalProgress} className="flex-1" label="Progress" />
              <span className="font-mono text-sm font-bold text-portal-ink">{project.physicalProgress.toFixed(0)}%</span>
            </div>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">Budget</p>
            <p className="mt-1 font-heading text-sm font-bold text-portal-ink">{formatLkr(project.budgetAllocated)}</p>
            <p className="text-[10px] text-portal-subtext">{formatLkr(project.budgetUtilised)} utilised</p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">Timeline</p>
            <p className="mt-1 text-[11px] font-semibold text-portal-ink">{formatDate(project.startDate)} → {formatDate(project.endDate)}</p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-portal-muted">Photos</p>
            <p className="mt-1 font-heading text-sm font-bold text-portal-ink">{photos.length} / {MAX_PHOTOS}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-portal-line px-5 py-3.5">
          {canUpload && (
            <>
              <button type="button" onClick={() => setProgressOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-[11px] font-bold text-white transition-colors hover:bg-primary-700">
                <PencilLine className="h-3.5 w-3.5" /> Update progress
              </button>
              <button type="button" onClick={() => setUploadOpen(true)} disabled={photos.length >= MAX_PHOTOS}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-portal-line bg-white px-4 text-[11px] font-bold text-portal-subtext transition-colors hover:bg-portal-input disabled:opacity-50 dark:bg-portal-surface">
                <UploadCloud className="h-3.5 w-3.5" /> Upload photos
              </button>
            </>
          )}
          {isAdminRole(user.role) && (
            <Link href={`${basePath}/overview/projects/${project.id}/edit`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-portal-line bg-white px-4 text-[11px] font-bold text-portal-subtext dark:bg-portal-surface">
              <PencilLine className="h-3.5 w-3.5" /> Edit project
            </Link>
          )}
          {photos.length >= MAX_PHOTOS && (
            <span className="self-center text-[10.5px] font-semibold text-amber-600">Limit reached. Delete a photo to add another.</span>
          )}
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Project sections">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn('rounded-xl px-4 py-2 text-xs font-bold transition-all',
              tab === t.key ? 'bg-primary-600 text-white shadow-glow' : 'border border-portal-line bg-white text-portal-subtext hover:bg-portal-input dark:bg-portal-surface')}>
            {t.label}
            {t.key === 'history' && pendingUpdates.length > 0 && canApprove && (
              <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-950">{pendingUpdates.length}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card-modern space-y-3 p-6" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-4 animate-pulse rounded bg-portal-input" />)}
        </div>
      ) : (
        <>
          {tab === 'overview' && <OverviewTab project={project} updates={updates} milestones={milestones} />}
          {tab === 'history' && (
            <HistoryTab updates={updates} canApprove={canApprove} onReview={setReviewTarget} />
          )}
          {tab === 'photos' && (
            <PhotosTab photos={photos} canUpload={canUpload} projectId={project.id}
              onUpload={() => setUploadOpen(true)} onLightbox={setLightbox} onDelete={setDeletePhoto}
              onCover={async (id) => { const r = await setCoverPhoto(id); if (r.error) toast.error(r.error); else { toast.success('Cover photo updated'); void load(); } }} />
          )}
          {tab === 'milestones' && <MilestonesTab milestones={milestones} />}
          {tab === 'documents' && <DocumentsTab documents={documents} />}
          {tab === 'activity' && <ActivityTab projectId={project.id} basePath={basePath} />}
        </>
      )}

      {progressOpen && (
        <ProgressModal project={project} user={user}
          onClose={() => setProgressOpen(false)}
          onDone={(msg) => { setProgressOpen(false); toast.success(msg); void load(); }} />
      )}
      {uploadOpen && (
        <UploadPhotosModal projectId={project.id} remaining={MAX_PHOTOS - photos.length}
          onClose={() => setUploadOpen(false)}
          onDone={(n) => { setUploadOpen(false); toast.success(`${n} photo${n === 1 ? '' : 's'} uploaded`); void load(); }} />
      )}
      {lightbox !== null && photos[lightbox] && (
        <Lightbox photos={photos} index={lightbox} onNavigate={setLightbox} onClose={() => setLightbox(null)} />
      )}
      {deletePhoto && (
        <ConfirmModal open title="Delete this photo?" variant="danger" confirmLabel="Yes, Delete"
          message="The photo will be removed from the gallery. This cannot be undone."
          onClose={() => setDeletePhoto(null)}
          onConfirm={async () => {
            const r = await deleteProjectPhoto(deletePhoto.id);
            if (r.error) { toast.error(r.error); setDeletePhoto(null); return; }
            toast.success('Photo deleted'); setDeletePhoto(null); void load();
          }} />
      )}
      {reviewTarget && (
        <ReviewModal update={reviewTarget} onClose={() => setReviewTarget(null)}
          onDone={() => { setReviewTarget(null); void load(); }} />
      )}
    </div>
  );
}

// ------------------------------------------------------------------- tabs

function OverviewTab({ project, updates, milestones }: {
  project: Project; updates: ProgressUpdate[]; milestones: Milestone[];
}) {
  const latest = updates[0];
  const pending = milestones.filter((m) => !m.completedAt);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Latest update" subtitle="Most recent progress entry">
        {latest ? (
          <div className="space-y-2 text-xs text-portal-subtext">
            <p><span className="font-semibold text-portal-ink">Physical:</span> {latest.physicalOld ?? '—'}% → {latest.physicalNew ?? '—'}%</p>
            <p><span className="font-semibold text-portal-ink">Financial:</span> {latest.financialOld ?? '—'}% → {latest.financialNew ?? '—'}%</p>
            {latest.status && <p><span className="font-semibold text-portal-ink">Status:</span> {STATUS_META[latest.status]?.label}</p>}
            {latest.remarks && <p className="leading-relaxed">{latest.remarks}</p>}
            <p className="font-mono text-[9px] uppercase text-portal-muted">
              {latest.state} · {relativeTime(latest.createdAt)}
            </p>
          </div>
        ) : <p className="text-xs text-portal-subtext">No progress updates yet.</p>}
      </Panel>
      <Panel title="Upcoming milestones" subtitle={`${pending.length} open`}>
        {pending.length === 0 ? (
          <p className="text-xs text-portal-subtext">No open milestones.</p>
        ) : (
          <ul className="space-y-2">
            {pending.slice(0, 6).map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-xl border border-portal-line px-3 py-2 text-xs">
                <span className="font-semibold text-portal-ink">{m.title}</span>
                <span className="font-mono text-[10px] text-portal-muted">{formatDate(m.dueDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function HistoryTab({ updates, canApprove, onReview }: {
  updates: ProgressUpdate[]; canApprove: boolean; onReview: (u: ProgressUpdate) => void;
}) {
  if (updates.length === 0) {
    return <Panel title="Progress history"><p className="text-xs text-portal-subtext">No updates recorded yet.</p></Panel>;
  }
  const approved = updates.filter((u) => u.state === 'approved' && u.physicalNew !== null);
  const maxP = Math.max(...approved.map((u) => u.physicalNew ?? 0), 1);
  return (
    <div className="space-y-4">
      <Panel title="Progress trend" subtitle="Approved physical progress over time">
        <div className="flex h-28 items-end gap-1">
          {approved.slice().reverse().map((u, i) => (
            <div key={u.id} className="flex-1 rounded-t bg-primary-400/80 transition-all hover:bg-primary-500"
              style={{ height: `${Math.max(((u.physicalNew ?? 0) / maxP) * 100, 4)}%` }}
              title={`${u.physicalNew}% · ${formatDate(u.createdAt)}`} />
          ))}
        </div>
      </Panel>
      <Panel title="Update log" subtitle={`${updates.length} entries`} bodyClassName="p-0">
        <ul className="divide-y divide-portal-line">
          {updates.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-portal-ink">
                  {u.physicalOld ?? '—'}% → {u.physicalNew ?? '—'}%
                  {u.status && <span className="ml-2 text-[10px] font-normal text-portal-muted">({STATUS_META[u.status]?.label})</span>}
                </p>
                {u.remarks && <p className="mt-0.5 truncate text-[10.5px] text-portal-subtext">{u.remarks}</p>}
                <p className="mt-1 font-mono text-[8.5px] uppercase tracking-wider text-portal-muted">
                  {formatDateTime(u.createdAt)} · {u.state}
                  {u.reviewComment ? ` · ${u.reviewComment}` : ''}
                </p>
              </div>
              <Badge tone={u.state === 'approved' ? 'success' : u.state === 'pending' ? 'warning' : 'danger'} dot={false}>
                {u.state}
              </Badge>
              {u.state === 'pending' && canApprove && (
                <button type="button" onClick={() => onReview(u)}
                  className="h-8 rounded-lg bg-primary-600 px-3 text-[10.5px] font-bold text-white hover:bg-primary-700">
                  Review
                </button>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function PhotosTab({ photos, canUpload, projectId, onUpload, onLightbox, onDelete, onCover }: {
  photos: Photo[]; canUpload: boolean; projectId: string;
  onUpload: () => void; onLightbox: (i: number) => void; onDelete: (p: Photo) => void;
  onCover: (id: string) => void;
}) {
  return (
    <Panel title="Photo gallery" subtitle={`${photos.length} / ${MAX_PHOTOS} photos`}
      action={canUpload ? (
        <button type="button" onClick={onUpload} disabled={photos.length >= MAX_PHOTOS}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-[11px] font-bold text-white disabled:opacity-50">
          <UploadCloud className="h-3.5 w-3.5" /> Upload
        </button>
      ) : undefined}>
      {photos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <ImageIcon className="h-8 w-8 text-portal-muted" />
          <p className="text-xs font-semibold text-portal-ink">No photos yet</p>
          {canUpload && <p className="text-[10.5px] text-portal-subtext">Upload up to {MAX_PHOTOS} photos for this project.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <div key={p.id} className="group relative overflow-hidden rounded-xl border border-portal-line bg-portal-input">
              <button type="button" onClick={() => onLightbox(i)} className="block aspect-square w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumbUrl ?? p.url} alt={p.caption ?? 'Project photo'} className="h-full w-full object-cover" loading="lazy" />
              </button>
              {p.isCover && (
                <span className="absolute left-2 top-2 rounded-full bg-primary-600 px-2 py-0.5 text-[8.5px] font-extrabold uppercase text-white">Cover</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                {!p.isCover && canUpload && (
                  <button type="button" onClick={() => onCover(p.id)} aria-label="Set as cover"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-portal-ink hover:bg-white">
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}
                {canUpload && (
                  <button type="button" onClick={() => onDelete(p)} aria-label="Delete photo"
                    className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg bg-danger-600 text-white hover:bg-danger-700">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {p.caption && <p className="truncate px-2 py-1.5 text-[9.5px] font-medium text-portal-subtext">{p.caption}</p>}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function MilestonesTab({ milestones }: { milestones: Milestone[] }) {
  if (milestones.length === 0) return <Panel title="Milestones"><p className="text-xs text-portal-subtext">No milestones defined.</p></Panel>;
  return (
    <Panel title="Milestones" subtitle={`${milestones.filter((m) => m.completedAt).length} of ${milestones.length} completed`}>
      <ul className="space-y-2">
        {milestones.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-xl border border-portal-line px-4 py-3">
            <span className={cn('flex h-6 w-6 items-center justify-center rounded-full',
              m.completedAt ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50' : 'bg-portal-input text-portal-muted')}>
              {m.completedAt ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('text-[12px] font-semibold', m.completedAt ? 'text-portal-muted line-through' : 'text-portal-ink')}>{m.title}</p>
              <p className="font-mono text-[9.5px] text-portal-muted">Due {formatDate(m.dueDate)}{m.completedAt ? ` · done ${formatDate(m.completedAt)}` : ''}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function DocumentsTab({ documents }: { documents: ProjectDocument[] }) {
  if (documents.length === 0) return <Panel title="Documents"><p className="text-xs text-portal-subtext">No documents attached.</p></Panel>;
  return (
    <Panel title="Documents" subtitle={`${documents.length} files`} bodyClassName="p-0">
      <ul className="divide-y divide-portal-line">
        {documents.map((d) => (
          <li key={d.id} className="flex items-center gap-3 px-4 py-3">
            <FileText className="h-4 w-4 text-portal-muted" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-portal-ink">{d.name}</p>
              <p className="text-[10px] text-portal-muted">{formatDate(d.createdAt)}{d.sizeBytes ? ` · ${(d.sizeBytes / 1024).toFixed(0)} KB` : ''}</p>
            </div>
            <a href={d.path} target="_blank" rel="noreferrer" className="text-portal-muted hover:text-primary-600" aria-label={`Download ${d.name}`}>
              <Download className="h-4 w-4" />
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ActivityTab({ projectId, basePath }: { projectId: string; basePath: string }) {
  const [events, setEvents] = useState<{ id: string; title: string; actorName: string | null; createdAt: string }[]>([]);
  useEffect(() => {
    fetch(`${basePath}/api/monitoring/activity?project=${projectId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((j) => setEvents(j.events ?? []))
      .catch(() => undefined);
  }, [basePath, projectId]);
  if (events.length === 0) return <Panel title="Activity"><p className="text-xs text-portal-subtext">No activity yet.</p></Panel>;
  return (
    <Panel title="Activity" subtitle="Latest events for this project" bodyClassName="p-0">
      <ul className="divide-y divide-portal-line">
        {events.map((e) => (
          <li key={e.id} className="flex items-center justify-between px-4 py-3 text-xs">
            <span className="font-semibold text-portal-ink">{e.title}</span>
            <span className="text-[10px] text-portal-muted">{e.actorName ?? 'System'} · {relativeTime(e.createdAt)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ------------------------------------------------------------- modals/forms

function ProgressModal({ project, user, onClose, onDone }: {
  project: Project; user: SessionUser; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [physical, setPhysical] = useState(project.physicalProgress);
  const [financial, setFinancial] = useState(project.financialProgress);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [remarks, setRemarks] = useState('');
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const isTO = user.role === 'technical_officer';
  const needsReason = isTO && physical < project.physicalProgress;

  async function submit() {
    setBusy(true);
    const r = await submitProgressUpdate({
      projectId: project.id, physicalNew: physical, financialNew: financial,
      status, remarks, reason: needsReason ? reason : undefined,
    });
    setBusy(false);
    if (r.error) { toast.error(r.error); setConfirm(false); return; }
    onDone(r.state === 'pending' ? 'Progress update submitted for review' : 'Progress updated');
  }

  return (
    <>
      <Modal open title="Update progress" onClose={() => !busy && onClose()}
        footer={
          <>
            <button type="button" onClick={onClose} disabled={busy}
              className="h-9 rounded-xl border border-portal-line bg-white px-4 text-[11.5px] font-semibold text-neutral-600 dark:bg-portal-surface">Cancel</button>
            <button type="button" disabled={busy || (needsReason && !reason.trim())}
              onClick={() => setConfirm(true)}
              className="h-9 rounded-xl bg-primary-600 px-4 text-[11.5px] font-semibold text-white disabled:opacity-50">
              Review &amp; submit
            </button>
          </>
        }>
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-portal-subtext">Physical progress</span>
              <span className="font-mono text-portal-ink">{physical.toFixed(0)}% (was {project.physicalProgress.toFixed(0)}%)</span>
            </div>
            <input type="range" min={0} max={100} step={1} value={physical}
              onChange={(e) => setPhysical(Number(e.target.value))} className="mt-2 w-full accent-primary-600" />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-portal-subtext">Financial progress</span>
              <span className="font-mono text-portal-ink">{financial.toFixed(0)}%</span>
            </div>
            <input type="range" min={0} max={100} step={1} value={financial}
              onChange={(e) => setFinancial(Number(e.target.value))} className="mt-2 w-full accent-primary-600" />
          </div>
          <label className="block">
            <span className="field-label">Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="mt-1.5 h-10 w-full rounded-xl border border-portal-line bg-white px-3 text-xs font-semibold text-portal-ink dark:bg-portal-surface">
              {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Remarks</span>
            <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2}
              className="mt-1.5 w-full rounded-xl border border-portal-line bg-portal-input px-3 py-2 text-xs text-portal-ink outline-none focus:border-primary-500" />
          </label>
          {needsReason && (
            <label className="block">
              <span className="field-label">Reason for decrease <span className="text-danger-500">*</span></span>
              <input value={reason} onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-danger-300 bg-danger-50 px-3 text-xs text-portal-ink outline-none" />
            </label>
          )}
        </div>
      </Modal>
      {confirm && (
        <ConfirmModal open title="Submit progress update?" variant="primary"
          confirmLabel={busy ? 'Submitting…' : 'Confirm'} loading={busy}
          onClose={() => setConfirm(false)} onConfirm={() => void submit()}
          message={
            <div className="space-y-1.5 text-left text-[12px]">
              <p>Physical: <b>{project.physicalProgress.toFixed(0)}%</b> → <b>{physical.toFixed(0)}%</b></p>
              <p>Financial: <b>{project.financialProgress.toFixed(0)}%</b> → <b>{financial.toFixed(0)}%</b></p>
              <p>Status: <b>{STATUS_META[project.status]?.label}</b> → <b>{STATUS_META[status]?.label}</b></p>
              <p className="pt-1 text-[10.5px] text-portal-muted">
                {isAdminRole(user.role) ? 'This applies immediately.' : 'This will be sent for approval by the district Administrator or Provincial Director.'}
              </p>
            </div>
          } />
      )}
    </>
  );
}

function UploadPhotosModal({ projectId, remaining, onClose, onDone }: {
  projectId: string; remaining: number; onClose: () => void; onDone: (n: number) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  function add(list: FileList | null) {
    if (!list) return;
    const errs: string[] = [];
    const ok: File[] = [];
    for (const f of Array.from(list)) {
      if (!PHOTO_TYPES.includes(f.type)) { errs.push(`${f.name}: unsupported type`); continue; }
      if (f.size > MAX_BYTES) { errs.push(`${f.name}: over 5 MB`); continue; }
      ok.push(f);
    }
    setErrors(errs);
    setFiles((prev) => [...prev, ...ok].slice(0, remaining));
  }

  async function upload() {
    setBusy(true);
    const payload = await Promise.all(files.map(async (f) => {
      const data = await new Promise<string>((res) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(',')[1] ?? '');
        r.readAsDataURL(f);
      });
      return { name: f.name, type: f.type, data };
    }));
    const r = await uploadProjectPhotos({ projectId, files: payload });
    setBusy(false);
    if (r.error) { toast.error(r.error); setConfirmOpen(false); return; }
    onDone(r.uploaded ?? files.length);
  }

  return (
    <>
      <Modal open title="Upload photos" onClose={() => !busy && onClose()}
        footer={
          <>
            <button type="button" onClick={onClose} disabled={busy}
              className="h-9 rounded-xl border border-portal-line bg-white px-4 text-[11.5px] font-semibold text-neutral-600 dark:bg-portal-surface">Cancel</button>
            <button type="button" disabled={busy || files.length === 0} onClick={() => setConfirmOpen(true)}
              className="h-9 rounded-xl bg-primary-600 px-4 text-[11.5px] font-semibold text-white disabled:opacity-50">
              Upload {files.length > 0 ? `${files.length} ` : ''}photo{files.length === 1 ? '' : 's'}
            </button>
          </>
        }>
        <div className="space-y-3">
          <label className="flex aspect-video cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-portal-line bg-portal-input text-center transition-colors hover:border-primary-400">
            <UploadCloud className="h-7 w-7 text-portal-muted" />
            <p className="mt-2 text-[11.5px] font-semibold text-portal-subtext">Drop photos or click to browse</p>
            <p className="text-[10px] text-portal-muted">JPG, PNG or WebP · max 5 MB each · {remaining} slot{remaining === 1 ? '' : 's'} left</p>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          </label>
          {errors.map((e) => <p key={e} className="text-[10.5px] font-semibold text-danger-600">{e}</p>)}
          {files.length > 0 && (
            <ul className="max-h-36 space-y-1 overflow-y-auto">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center justify-between rounded-lg border border-portal-line px-2.5 py-1.5 text-[11px]">
                  <span className="truncate font-medium text-portal-ink">{f.name}</span>
                  <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}
                    className="text-portal-muted hover:text-danger-600"><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
      {confirmOpen && (
        <ConfirmModal open title={`Upload ${files.length} photo${files.length === 1 ? '' : 's'}?`} variant="primary"
          confirmLabel={busy ? 'Uploading…' : 'Confirm & Upload'} loading={busy}
          onClose={() => setConfirmOpen(false)} onConfirm={() => void upload()}
          message={<p className="text-left text-[12px]">{files.map((f) => f.name).join(', ')}</p>} />
      )}
    </>
  );
}

function ReviewModal({ update, onClose, onDone }: {
  update: ProgressUpdate; onClose: () => void; onDone: () => void;
}) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  async function decide(approve: boolean) {
    setBusy(true);
    const r = await reviewProgressUpdate({ updateId: update.id, approve, comment });
    setBusy(false);
    if (r.error) { toast.error(r.error); onClose(); return; }
    toast.success(approve ? 'Update approved' : 'Update returned');
    onDone();
  }
  return (
    <ConfirmModal open title="Review progress update" variant="primary"
      confirmLabel={busy ? 'Saving…' : 'Approve'} loading={busy}
      onClose={onClose} onConfirm={() => void decide(true)}
      message={
        <div className="space-y-2 text-left">
          <p className="text-[12px]">Physical {update.physicalOld ?? '—'}% → <b>{update.physicalNew ?? '—'}%</b></p>
          <input value={comment} onChange={(e) => setComment(e.target.value)}
            placeholder="Review comment (optional)"
            className="h-10 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs text-portal-ink outline-none" />
          <button type="button" disabled={busy} onClick={() => void decide(false)}
            className="text-[10.5px] font-bold text-danger-600 hover:underline">Return to officer instead</button>
        </div>
      } />
  );
}

function Lightbox({ photos, index, onNavigate, onClose }: {
  photos: Photo[]; index: number; onNavigate: (i: number) => void; onClose: () => void;
}) {
  const p = photos[index];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onNavigate((index + 1) % photos.length);
      if (e.key === 'ArrowLeft') onNavigate((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, photos.length, onNavigate, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <button type="button" onClick={(e) => { e.stopPropagation(); onNavigate((index - 1 + photos.length) % photos.length); }}
        className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" aria-label="Previous photo"><ChevronLeftIcon /></button>
      <figure className="max-h-[85vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.url} alt={p.caption ?? 'Project photo'} className="max-h-[75vh] max-w-full rounded-xl object-contain" />
        <figcaption className="mt-2 text-center text-xs text-white/80">
          {p.caption && <span className="font-semibold">{p.caption} · </span>}
          {formatDateTime(p.createdAt)} · {index + 1}/{photos.length}
        </figcaption>
      </figure>
      <button type="button" onClick={(e) => { e.stopPropagation(); onNavigate((index + 1) % photos.length); }}
        className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" aria-label="Next photo"><ChevronRightIcon /></button>
      <a href={p.url} download target="_blank" rel="noreferrer"
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" aria-label="Download photo"><Download className="h-4 w-4" /></a>
      <button type="button" onClick={onClose} className="absolute right-4 top-16 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" aria-label="Close"><X className="h-4 w-4" /></button>
    </div>
  );
}
function ChevronLeftIcon() { return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>; }
function ChevronRightIcon() { return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>; }
