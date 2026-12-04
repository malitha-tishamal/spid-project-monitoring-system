import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { avatarPublicUrl } from '@/lib/supabase/storage';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import { districtScope } from './types';
import type {
  ActivityEvent,
  District,
  Milestone,
  OverviewSummary,
  Photo,
  ProgressUpdate,
  Project,
  ProjectDocument,
  ProjectStatus,
} from './types';
import { ACTIVE_STATUSES, STATUS_META, normalizeStatus, PROJECT_STATUSES } from './types';
import { getDistrictCards, getHubProjectById, getAllProgressLogs, getHubProjects } from '@/lib/data/district-hub-store';
import type { HubProject } from '@/lib/data/district-hub-store';

const PHOTO_BUCKET = 'project-media';

const FALLBACK_DISTRICTS: District[] = [
  {
    id: 'galle',
    slug: 'galle',
    name: 'Galle',
    shortCode: 'GAL',
    deoName: 'Eng. M.D. Senaratne (DE)',
    deoPhone: '091-2234567',
    coverImageUrl: '/districts/galle-thumb.webp',
    coverImagePath: null,
    sortOrder: 1,
  },
  {
    id: 'matara',
    slug: 'matara',
    name: 'Matara',
    shortCode: 'MAT',
    deoName: 'Eng. S.K. Wanigasooriya (DE)',
    deoPhone: '041-2223456',
    coverImageUrl: '/districts/matara-thumb.webp',
    coverImagePath: null,
    sortOrder: 2,
  },
  {
    id: 'hambantota',
    slug: 'hambantota',
    name: 'Hambantota',
    shortCode: 'HBT',
    deoName: 'Eng. C.A. Samaradiwakara (DE)',
    deoPhone: '047-2221234',
    coverImageUrl: '/districts/hambantota-thumb.webp',
    coverImagePath: null,
    sortOrder: 3,
  },
];

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

function bust(url: string | null, version?: string | null): string | null {
  if (!url) return null;
  return `${url}${url.includes('?') ? '&' : '?'}v=${version ?? Date.now()}`;
}

type DistrictRow = {
  id: string; slug: string; name: string; short_code: string;
  deo_name: string | null; deo_phone: string | null;
  cover_image_url: string | null; cover_image_path: string | null;
  sort_order: number;
};

function fromDistrict(row: DistrictRow): District {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortCode: row.short_code,
    deoName: row.deo_name,
    deoPhone: row.deo_phone,
    coverImageUrl: row.cover_image_url ?? mediaUrl(row.cover_image_path),
    coverImagePath: row.cover_image_path,
    sortOrder: row.sort_order,
  };
}

export async function listDistricts(): Promise<District[]> {
  const admin = createAdminClient();
  if (!admin) return FALLBACK_DISTRICTS;
  const { data, error } = await admin
    .from('districts')
    .select('id, slug, name, short_code, deo_name, deo_phone, cover_image_url, cover_image_path, sort_order')
    .is('deleted_at', null)
    .eq('active', true)
    .order('sort_order');
  if (error || !data || data.length === 0) return FALLBACK_DISTRICTS;
  return (data as DistrictRow[]).map(fromDistrict);
}

export async function getDistrictBySlug(slug: string): Promise<District | null> {
  const admin = createAdminClient();
  if (!admin) {
    return FALLBACK_DISTRICTS.find((d) => d.slug.toLowerCase() === slug.toLowerCase()) ?? null;
  }
  const { data, error } = await admin
    .from('districts')
    .select('id, slug, name, short_code, deo_name, deo_phone, cover_image_url, cover_image_path, sort_order')
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();
  if (error || !data) {
    return FALLBACK_DISTRICTS.find((d) => d.slug.toLowerCase() === slug.toLowerCase()) ?? null;
  }
  return fromDistrict(data as DistrictRow);
}

type ProjectRow = {
  id: string; code: string; name: string;
  district_id: string; contractor: string | null; engineer: string | null;
  project_type: string | null;
  budget_allocated: number; budget_utilised: number;
  physical_progress: number; financial_progress: number; status: string;
  cover_photo_id: string | null;
  start_date: string | null; end_date: string | null;
  created_at: string; updated_at: string;
  districts?: { slug: string; name: string; short_code: string } | null;
  project_photos?: { id: string; is_cover: boolean; url: string; created_at: string }[] | null;
};

const PROJECT_SELECT = `
  id, code, name, district_id, contractor, engineer, project_type,
  budget_allocated, budget_utilised, physical_progress, financial_progress, status,
  cover_photo_id, start_date, end_date, created_at, updated_at,
  districts:district_id (slug, name, short_code),
  project_photos (id, is_cover, url, created_at)
`;

function fromProject(row: ProjectRow): Project {
  const photos = row.project_photos ?? [];
  const cover = row.cover_photo_id
    ? photos.find((p) => p.id === row.cover_photo_id)
    : photos.find((p) => p.is_cover);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    districtId: row.district_id,
    districtSlug: row.districts?.slug ?? '',
    districtName: row.districts?.name ?? '',
    districtShortCode: row.districts?.short_code ?? '',
    contractor: row.contractor,
    engineer: row.engineer,
    projectType: row.project_type,
    budgetAllocated: Number(row.budget_allocated) || 0,
    budgetUtilised: Number(row.budget_utilised) || 0,
    physicalProgress: Number(row.physical_progress) || 0,
    financialProgress: Number(row.financial_progress) || 0,
    status: normalizeStatus(row.status),
    coverPhotoUrl: cover?.url ?? photos[0]?.url ?? null,
    startDate: row.start_date,
    endDate: row.end_date,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
    photoCount: photos.length,
  };
}

/** District names the user may see; null = unrestricted (PD). */
export async function scopedDistrictIds(user: SessionUser): Promise<string[] | null> {
  const scope = districtScope(user);
  if (scope === null) return null;
  if (scope.length === 0) return [];
  const districts = await listDistricts();
  return districts.filter((d) => scope.includes(d.name)).map((d) => d.id);
}

async function scopedProjectQuery(user: SessionUser) {
  const admin = createAdminClient();
  if (!admin) return null;
  const districtIds = await scopedDistrictIds(user);
  if (districtIds !== null && districtIds.length === 0) return { admin: null, districtIds };
  return { admin, districtIds };
}

export async function listProjects(opts: {
  user: SessionUser;
  districtId?: string;
  status?: ProjectStatus;
  query?: string;
  sort?: 'progress' | 'budget' | 'updated';
  limit?: number;
  offset?: number;
}): Promise<{ projects: Project[]; total: number }> {
  const ctx = await scopedProjectQuery(opts.user);
  if (!ctx?.admin) return { projects: [], total: 0 };
  const { admin } = ctx;

  let q = admin
    .from('projects')
    .select(PROJECT_SELECT, { count: 'exact' })
    .is('deleted_at', null);

  const districtIds = opts.districtId ? [opts.districtId] : ctx.districtIds;
  if (districtIds !== null) {
    if (districtIds.length === 0) return { projects: [], total: 0 };
    q = q.in('district_id', districtIds);
  }
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.query) {
    const needle = opts.query.trim().replace(/[%_]/g, '');
    if (needle) q = q.or(`name.ilike.%${needle}%,code.ilike.%${needle}%`);
  }
  const sortCol =
    opts.sort === 'budget' ? 'budget_allocated'
    : opts.sort === 'updated' ? 'updated_at'
    : 'physical_progress';
  q = q.order(sortCol, { ascending: false }).order('created_at', { ascending: false });
  if (opts.limit) q = q.range(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit - 1);

  const { data, error, count } = await q;
  if (error || !data) return { projects: [], total: count ?? 0 };
  return { projects: (data as unknown as ProjectRow[]).map(fromProject), total: count ?? data.length };
}

export async function getProject(id: string, user: SessionUser): Promise<Project | null> {
  const admin = createAdminClient();
  if (admin) {
    const { data } = await admin
      .from('projects')
      .select(PROJECT_SELECT)
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();
    if (data) {
      return fromProject(data as unknown as ProjectRow);
    }
  }

  // Fallback to store
  const hubP = getHubProjectById(id);
  if (!hubP) return null;
  return {
    id: hubP.id,
    code: hubP.code,
    name: hubP.name,
    districtId: hubP.districtSlug,
    districtSlug: hubP.districtSlug,
    districtName: hubP.districtName,
    districtShortCode: hubP.districtSlug.slice(0, 3).toUpperCase(),
    contractor: hubP.contractor,
    engineer: hubP.engineer,
    projectType: hubP.projectType,
    budgetAllocated: hubP.budgetAllocated,
    budgetUtilised: hubP.budgetUtilised,
    physicalProgress: hubP.physicalProgress,
    financialProgress: hubP.financialProgress,
    status: normalizeStatus(hubP.status),
    coverPhotoUrl: hubP.coverPhotoUrl ?? null,
    startDate: hubP.startDate,
    endDate: hubP.endDate,
    updatedAt: hubP.updatedAt,
    createdAt: hubP.createdAt,
    photoCount: 1,
  };
}

export async function listPhotos(projectId: string): Promise<Photo[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('project_photos')
    .select('id, project_id, url, thumb_url, path, caption, taken_at, milestone_id, uploaded_by, is_cover, created_at')
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as unknown as {
    id: string; project_id: string; url: string; thumb_url: string | null; path: string | null;
    caption: string | null; taken_at: string | null; milestone_id: string | null;
    uploaded_by: string | null; is_cover: boolean; created_at: string;
  }[]).map((r) => ({
    id: r.id, projectId: r.project_id, url: bust(r.url) ?? r.url, thumbUrl: bust(r.thumb_url ?? r.url) ?? r.url,
    caption: r.caption, takenAt: r.taken_at, milestoneId: r.milestone_id,
    uploadedByName: null, isCover: r.is_cover, createdAt: r.created_at,
  }));
}

export async function countPhotos(projectId: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { count } = await admin
    .from('project_photos')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId)
    .is('deleted_at', null);
  return count ?? 0;
}

export async function listProgressUpdates(projectId: string): Promise<ProgressUpdate[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('progress_updates')
    .select('id, project_id, physical_old, physical_new, financial_old, financial_new, status, remarks, submitted_by, state, review_comment, reviewed_at, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as {
    id: string; project_id: string;
    physical_old: number | null; physical_new: number | null;
    financial_old: number | null; financial_new: number | null;
    status: string | null; remarks: string | null; submitted_by: string | null;
    state: 'pending' | 'approved' | 'returned'; review_comment: string | null;
    reviewed_at: string | null; created_at: string;
  }[]).map((r) => ({
    id: r.id, projectId: r.project_id,
    physicalOld: r.physical_old, physicalNew: r.physical_new,
    financialOld: r.financial_old, financialNew: r.financial_new,
    status: r.status ? normalizeStatus(r.status) : null,
    remarks: r.remarks, submittedByName: null, state: r.state,
    reviewComment: r.review_comment, reviewedAt: r.reviewed_at, createdAt: r.created_at,
  }));
}

export async function listMilestones(projectId: string): Promise<Milestone[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('project_milestones')
    .select('id, project_id, title, due_date, completed_at')
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .order('due_date', { ascending: true });
  if (error || !data) return [];
  return (data as { id: string; project_id: string; title: string; due_date: string | null; completed_at: string | null }[])
    .map((r) => ({ id: r.id, projectId: r.project_id, title: r.title, dueDate: r.due_date, completedAt: r.completed_at }));
}

export async function listDocuments(projectId: string): Promise<ProjectDocument[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('project_documents')
    .select('id, project_id, name, path, size_bytes, created_at')
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as { id: string; project_id: string; name: string; path: string; size_bytes: number | null; created_at: string }[])
    .map((r) => ({ id: r.id, projectId: r.project_id, name: r.name, path: r.path, sizeBytes: r.size_bytes, createdAt: r.created_at }));
}

export async function listActivity(opts: {
  user: SessionUser;
  districtId?: string | null;
  limit?: number;
}): Promise<ActivityEvent[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const districtIds = await scopedDistrictIds(opts.user);
  let q = admin
    .from('activity_events')
    .select('id, project_id, district_id, actor_name, kind, title, detail, link, created_at, projects:project_id (code)')
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 10);
  if (opts.districtId) q = q.eq('district_id', opts.districtId);
  else if (districtIds !== null) {
    if (districtIds.length === 0) return [];
    q = q.in('district_id', districtIds);
  }
  const { data, error } = await q;
  if (error || !data) return [];
  return (data as unknown as {
    id: string; project_id: string | null; district_id: string | null;
    actor_name: string | null; kind: string; title: string; detail: string | null;
    link: string | null; created_at: string;
    projects?: { code: string } | null;
  }[]).map((r) => ({
    id: r.id, projectId: r.project_id, projectCode: r.projects?.code ?? null,
    districtId: r.district_id, actorName: r.actor_name, kind: r.kind,
    title: r.title, detail: r.detail, link: r.link, createdAt: r.created_at,
  }));
}

async function countProjects(where: string, value?: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  let q = admin.from('projects').select('id', { count: 'exact', head: true }).is('deleted_at', null);
  if (where === 'status' && value) q = q.eq('status', value);
  if (where === 'active') q = q.in('status', ACTIVE_STATUSES);
  const { count } = await q;
  return count ?? 0;
}

async function sumProjects(column: 'budget_allocated' | 'budget_utilised'): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { data } = await admin.from('projects').select(column).is('deleted_at', null);
  return (data ?? []).reduce((sum, row) => sum + (Number((row as Record<string, number>)[column]) || 0), 0);
}

const HUB_STATUS_ORDER: string[] = [...PROJECT_STATUSES, 'completed'];

function hubStatusMeta(status: string): { label: string; color: string } {
  if (status === 'completed') return { label: 'Completed', color: '#0D9488' };
  const meta = STATUS_META[status as ProjectStatus];
  return meta ? { label: meta.label, color: meta.color } : { label: status, color: '#94A3B8' };
}

function hubProjectToProject(p: HubProject, district: District | undefined): Project {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    districtId: district?.id ?? p.districtSlug,
    districtSlug: p.districtSlug,
    districtName: district?.name ?? p.districtName,
    districtShortCode: district?.shortCode ?? p.districtSlug.slice(0, 3).toUpperCase(),
    contractor: p.contractor || null,
    engineer: p.engineer || null,
    projectType: p.projectType || null,
    budgetAllocated: p.budgetAllocated,
    budgetUtilised: p.budgetUtilised,
    physicalProgress: p.physicalProgress,
    financialProgress: p.financialProgress,
    status: PROJECT_STATUSES.includes(p.status as ProjectStatus) ? (p.status as ProjectStatus) : 'monitoring',
    coverPhotoUrl: p.coverPhotoUrl ?? null,
    startDate: p.startDate || null,
    endDate: p.endDate || null,
    updatedAt: p.updatedAt,
    createdAt: p.createdAt,
    photoCount: p.inspectionPhotos?.length ?? 0,
  };
}

export const getOverviewSummary = cache(async function getOverviewSummary(
  user: SessionUser,
): Promise<OverviewSummary | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  const districtIds = await scopedDistrictIds(user);
  const districts = await listDistricts();
  const scopedDistricts = districtIds === null
    ? districts
    : districts.filter((d) => districtIds.includes(d.id));

  // Projects scoped to the user's districts.
  let pq = admin.from('projects').select('id, status, budget_allocated, budget_utilised, physical_progress, created_at, district_id, updated_at')
    .is('deleted_at', null);
  if (districtIds !== null) {
    if (districtIds.length === 0) {
      return emptySummary(user);
    }
    pq = pq.in('district_id', districtIds);
  }
  const { data: projectRows } = await pq;
  const rows = (projectRows ?? []) as {
    id: string; status: string; budget_allocated: number; budget_utilised: number;
    physical_progress: number; created_at: string; district_id: string; updated_at: string;
  }[];

  const total = rows.length;
  const active = rows.filter((r) => ACTIVE_STATUSES.includes(normalizeStatus(r.status) as ProjectStatus)).length;
  const now = new Date();

  // Real scheme records live in the hub store; Supabase project tables may be empty.
  const hubYear = now.getFullYear();
  const monthEnd = new Date(hubYear, now.getMonth() + 1, 0, 23, 59, 59, 999);
  const scopedSlugs = new Set(scopedDistricts.map((d) => d.slug.toLowerCase()));
  const districtBySlug = new Map(districts.map((d) => [d.slug.toLowerCase(), d]));
  const hubProjects = getHubProjects().filter((p) => scopedSlugs.has(p.districtSlug.toLowerCase()));
  const hubYearProjects = hubProjects.filter(
    (p) => p.year === hubYear && new Date(p.startDate).getTime() <= monthEnd.getTime(),
  );

  const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  const newThisQuarter = rows.filter((r) => new Date(r.created_at) >= quarterStart).length;

  const allocated = rows.reduce((s, r) => s + (Number(r.budget_allocated) || 0), 0);
  const utilised = rows.reduce((s, r) => s + (Number(r.budget_utilised) || 0), 0);
  const utilPct = allocated > 0 ? (utilised / allocated) * 100 : 0;

  // MoM delta: compare this month's utilisation vs last month's from progress_updates.
  let budgetDeltaPct: number | null = null;
  {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const { data: upd } = await admin
      .from('progress_updates')
      .select('financial_new, created_at, project_id')
      .eq('state', 'approved');
    const inRange = (upd ?? []).filter((u) => {
      const d = new Date((u as { created_at: string }).created_at);
      return d >= prevStart;
    });
    const thisMonth = inRange.filter((u) => new Date((u as { created_at: string }).created_at) >= monthStart)
      .reduce((s, u) => s + (Number((u as { financial_new: number }).financial_new) || 0), 0);
    const lastMonth = inRange.filter((u) => {
      const d = new Date((u as { created_at: string }).created_at);
      return d >= prevStart && d < monthStart;
    }).reduce((s, u) => s + (Number((u as { financial_new: number }).financial_new) || 0), 0);
    if (lastMonth > 0) budgetDeltaPct = ((thisMonth - lastMonth) / lastMonth) * 100;
  }

  // Digital assets (from profiles-linked table if present, else 0).
  let digitalAssets = 0;
  let assetsVerifiedPct = 0;
  let assetsAddedThisMonth = 0;
  {
    const { data: assets, error: assetErr } = await admin
      .from('digital_assets')
      .select('id, verified, created_at');
    if (!assetErr && assets) {
      digitalAssets = assets.length;
      const verified = assets.filter((a) => (a as { verified: boolean }).verified).length;
      assetsVerifiedPct = digitalAssets ? (verified / digitalAssets) * 100 : 0;
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      assetsAddedThisMonth = assets.filter((a) => new Date((a as { created_at: string }).created_at) >= monthStart).length;
    }
  }

  // Budget by district for the current programme year.
  const budgetByDistrict = scopedDistricts.map((d) => {
    const dp = hubYearProjects.filter((p) => p.districtSlug.toLowerCase() === d.slug.toLowerCase());
    return {
      districtId: d.id, slug: d.slug, name: d.name, shortCode: d.shortCode,
      allocated: dp.reduce((s, p) => s + (Number(p.budgetAllocated) || 0), 0),
      utilised: dp.reduce((s, p) => s + (Number(p.budgetUtilised) || 0), 0),
      projectCount: dp.length,
    };
  });

  // Status breakdown for the current programme year.
  const hubStatusCounts = new Map<string, number>();
  for (const p of hubYearProjects) {
    hubStatusCounts.set(p.status, (hubStatusCounts.get(p.status) ?? 0) + 1);
  }
  const statusBreakdown = HUB_STATUS_ORDER
    .filter((s) => hubStatusCounts.has(s))
    .map((s) => {
      const meta = hubStatusMeta(s);
      const count = hubStatusCounts.get(s) ?? 0;
      return {
        status: s,
        label: meta.label,
        color: meta.color,
        count,
        pct: hubYearProjects.length ? (count / hubYearProjects.length) * 100 : 0,
      };
    });

  const activeByDistrict = scopedDistricts.map((d) => ({
    slug: d.slug,
    shortCode: d.shortCode,
    count: rows.filter((r) => r.district_id === d.id && ACTIVE_STATUSES.includes(normalizeStatus(r.status) as ProjectStatus)).length,
  }));

  // District cards with alerts.
  const { data: pendingUpdates } = await admin
    .from('progress_updates')
    .select('id, project_id')
    .eq('state', 'pending');
  const pendingByDistrict = new Map<string, number>();
  if (pendingUpdates?.length) {
    const { data: pRows } = await admin.from('projects').select('id, district_id').in('id', pendingUpdates.map((u) => (u as { project_id: string }).project_id));
    for (const p of pRows ?? []) {
      const did = (p as { district_id: string }).district_id;
      pendingByDistrict.set(did, (pendingByDistrict.get(did) ?? 0) + 1);
    }
  }
  const { data: upcomingMilestones } = await admin
    .from('project_milestones')
    .select('title, due_date, project_id, projects:project_id (district_id, name)')
    .is('completed_at', null)
    .is('deleted_at', null)
    .gte('due_date', new Date().toISOString().slice(0, 10))
    .order('due_date', { ascending: true })
    .limit(50);

  const districtCards = await Promise.all(scopedDistricts.map(async (d) => {
    const dr = rows.filter((r) => r.district_id === d.id);
    const dAllocated = dr.reduce((s, r) => s + (Number(r.budget_allocated) || 0), 0);
    const dUtilised = dr.reduce((s, r) => s + (Number(r.budget_utilised) || 0), 0);
    const dActive = dr.filter((r) => ACTIVE_STATUSES.includes(normalizeStatus(r.status) as ProjectStatus)).length;
    const progressPct = dr.length ? dr.reduce((s, r) => s + (Number(r.physical_progress) || 0), 0) / dr.length : 0;

    let alert: OverviewSummary['districts'][number]['alert'] = { kind: 'none', text: 'No alerts' };
    const pendingCount = pendingByDistrict.get(d.id) ?? 0;
    if (pendingCount > 0) {
      alert = { kind: 'reports', text: `${pendingCount} progress update${pendingCount === 1 ? '' : 's'} awaiting review` };
    } else {
      const next = (upcomingMilestones ?? []).find((m) => {
        const proj = (m as { projects?: { district_id?: string } | null }).projects;
        return proj?.district_id === d.id;
      }) as { title?: string; due_date?: string } | undefined;
      if (next?.due_date) {
        alert = { kind: 'milestone', text: `${next.title ?? 'Milestone'} due ${next.due_date}` };
      }
    }

    return {
      ...d,
      projectCount: dr.length,
      activeCount: dActive,
      budgetUtilisedPct: dAllocated > 0 ? (dUtilised / dAllocated) * 100 : 0,
      progressPct,
      alert,
    };
  }));

  // Ongoing projects: current-year works ordered by allocation.
  const ongoingAll = hubYearProjects
    .filter((p) => p.status !== 'completed')
    .sort((a, b) => b.budgetAllocated - a.budgetAllocated);
  const ongoingTotal = ongoingAll.length;
  const ongoingProjects = ongoingAll
    .slice(0, 5)
    .map((p) => hubProjectToProject(p, districtBySlug.get(p.districtSlug.toLowerCase())));

  const [{ count: pendingAccounts }, { count: pendingProgress }] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending').is('deleted_at', null).then((r) => ({ count: r.count ?? 0 })),
    admin.from('progress_updates').select('id', { count: 'exact', head: true }).eq('state', 'pending').then((r) => ({ count: r.count ?? 0 })),
  ]);

  const hubProjectById = new Map(hubProjects.map((p) => [p.id, p]));
  const hubActivity: ActivityEvent[] = [
    ...getAllProgressLogs()
      .filter((l) => hubProjectById.has(l.projectId))
      .map((l) => {
        const p = hubProjectById.get(l.projectId)!;
        return {
          id: `log-${l.id}`, projectId: l.projectId, projectCode: p.code, districtId: null,
          actorName: l.submittedByName || l.submittedBy || null, kind: 'progress',
          title: `${p.name} reported ${Math.round(l.physicalProgress)}% physical progress`,
          detail: l.remarks || null, link: `/overview/projects/${l.projectId}`, createdAt: l.createdAt,
        };
      }),
    ...hubProjects.map((p) => ({
      id: `hub-${p.id}`, projectId: p.id, projectCode: p.code, districtId: null,
      actorName: p.lastUpdatedBy ?? null, kind: 'progress',
      title: `${p.name} — ${Math.round(p.physicalProgress)}% complete`,
      detail: p.remarks ?? null, link: `/overview/projects/${p.id}`, createdAt: p.updatedAt,
    })),
  ];
  const recentActivity = [...hubActivity, ...(await listActivity({ user, limit: 10 }))]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  const fy = await getSetting('fiscal_year');

  // Year KPI cards read the hub store so they reflect the schemes officers maintain.
  const hubCards = getDistrictCards(now);
  const yearByDistrict = scopedDistricts.map((d) => {
    const card = hubCards.find((c) => c.slug.toLowerCase() === d.slug.toLowerCase());
    return {
      slug: d.slug,
      name: d.name,
      shortCode: d.shortCode,
      totalProjects: card?.totalProjects ?? 0,
      activeProjects: card?.activeSchemesCount ?? 0,
      allocated: card?.allocatedAmount ?? 0,
      utilised: card?.utilisedAmount ?? 0,
      physicalPct: card?.physicalPct ?? 0,
      financialPct: card?.financialPct ?? 0,
    };
  });
  const yearTotals = yearByDistrict.reduce(
    (acc, d) => ({
      totalProjects: acc.totalProjects + d.totalProjects,
      activeProjects: acc.activeProjects + d.activeProjects,
      allocated: acc.allocated + d.allocated,
      utilised: acc.utilised + d.utilised,
    }),
    { totalProjects: 0, activeProjects: 0, allocated: 0, utilised: 0 },
  );

  return {
    fiscalYear: typeof fy?.label === 'string' ? fy.label : 'FY 2026/27',
    generatedAt: now.toISOString(),
    yearStats: {
      year: hubYear,
      fiscalLabel: `FY ${hubYear}`,
      byDistrict: yearByDistrict,
      totals: {
        ...yearTotals,
        activePct: yearTotals.totalProjects > 0 ? (yearTotals.activeProjects / yearTotals.totalProjects) * 100 : 0,
        utilisedPct: yearTotals.allocated > 0 ? (yearTotals.utilised / yearTotals.allocated) * 100 : 0,
      },
    },
    kpis: {
      totalProjects: total,
      newThisQuarter,
      activeProjects: active,
      activePctOfPipeline: total ? (active / total) * 100 : 0,
      activeByDistrict: activeByDistrict.filter((d) => scopedDistricts.some((sd) => sd.slug === d.slug)),
      budgetUtilisedPct: utilPct,
      budgetUtilisedAmount: utilised,
      budgetAllocatedAmount: allocated,
      budgetDeltaPct,
      digitalAssets,
      assetsVerifiedPct,
      assetsAddedThisMonth,
    },
    budgetByDistrict,
    statusBreakdown,
    districts: districtCards,
    ongoingProjects,
    ongoingTotal,
    pendingApprovals: { accounts: pendingAccounts, progressUpdates: pendingProgress },
    recentActivity,
  };
});

function emptySummary(user: SessionUser): OverviewSummary {
  const year = new Date().getFullYear();
  return {
    fiscalYear: 'FY 2026/27',
    generatedAt: new Date().toISOString(),
    yearStats: {
      year,
      fiscalLabel: `FY ${year}`,
      byDistrict: [],
      totals: {
        totalProjects: 0, activeProjects: 0, activePct: 0,
        allocated: 0, utilised: 0, utilisedPct: 0,
      },
    },
    kpis: {
      totalProjects: 0, newThisQuarter: 0, activeProjects: 0, activePctOfPipeline: 0,
      activeByDistrict: [], budgetUtilisedPct: 0, budgetUtilisedAmount: 0,
      budgetAllocatedAmount: 0, budgetDeltaPct: null,
      digitalAssets: 0, assetsVerifiedPct: 0, assetsAddedThisMonth: 0,
    },
    budgetByDistrict: [], statusBreakdown: [], districts: [],
    ongoingProjects: [], ongoingTotal: 0,
    pendingApprovals: { accounts: 0, progressUpdates: 0 },
    recentActivity: [],
  };
}

async function getSetting(key: string): Promise<Record<string, unknown> | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from('app_settings').select('value').eq('key', key).maybeSingle();
  return (data?.value as Record<string, unknown>) ?? null;
}

export { countProjects, sumProjects, isAdminRole };
export { avatarPublicUrl };
