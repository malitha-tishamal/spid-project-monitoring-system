'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { getSessionUser } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { isAdminRole, type Role } from '@/lib/auth/roles';
import { messages } from '@/lib/messages';
import { recordAuthEvent } from '@/lib/auth/audit';
import { districtScope, normalizeStatus, type ProjectStatus } from './types';
import type { SessionUser } from '@/lib/auth/types';
import { getHubProjectById, recordProjectDataEntry } from '@/lib/data/district-hub-store';

const PHOTO_BUCKET = 'project-media';
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTOS = 20;

async function actor(): Promise<SessionUser | null> {
  return getSessionUser();
}

async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    userAgent: h.get('user-agent'),
  };
}

function mediaUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return `${base}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

async function logActivity(entry: {
  projectId?: string | null;
  districtId?: string | null;
  user: SessionUser;
  kind: string;
  title: string;
  detail?: string | null;
  link?: string | null;
}) {
  const admin = createAdminClient();
  if (!admin) return;
  await admin.from('activity_events').insert({
    project_id: entry.projectId ?? null,
    district_id: entry.districtId ?? null,
    actor_id: entry.user.id,
    actor_name: entry.user.fullName,
    kind: entry.kind,
    title: entry.title,
    detail: entry.detail ?? null,
    link: entry.link ?? null,
  });
}

/** Can this user touch projects in the given district? */
async function canAccessDistrict(user: SessionUser, districtId: string): Promise<boolean> {
  const scope = districtScope(user);
  if (scope === null) return true;
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin.from('districts').select('name').eq('id', districtId).maybeSingle();
  return Boolean(data && scope.includes((data as { name: string }).name));
}

/** PD or the district's Administrator may approve progress updates. */
async function canApprove(user: SessionUser, districtId: string): Promise<boolean> {
  if (user.role === 'provincial_director') return true;
  if (user.role !== 'admin') return false;
  return canAccessDistrict(user, districtId);
}

async function projectDistrict(projectId: string): Promise<{ districtId: string; name: string; code: string } | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from('projects')
    .select('district_id, code, districts:district_id (name)')
    .eq('id', projectId)
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as { district_id: string; code: string; districts?: { name: string } | null };
  return { districtId: row.district_id, name: row.districts?.name ?? '', code: row.code };
}

// ------------------------------------------------------------- progress flow

export async function submitProgressUpdate(input: {
  projectId: string;
  physicalNew: number;
  financialNew: number;
  status?: string;
  remarks?: string;
  reason?: string;
}): Promise<{ error?: string; ok?: true; updateId?: string; state?: 'pending' | 'approved' }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };

  // Check if project exists in hub store
  const hubP = getHubProjectById(input.projectId);
  if (hubP) {
    const res = recordProjectDataEntry({
      projectId: input.projectId,
      physicalProgress: Number(input.physicalNew) || 0,
      financialProgress: Number(input.financialNew) || 0,
      status: input.status,
      remarks: input.remarks || input.reason || '',
      submittedBy: user.id,
      submittedByName: user.fullName || user.role,
      role: user.role,
    });
    return { ok: true, updateId: res?.log.id, state: 'approved' };
  }

  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const proj = await projectDistrict(input.projectId);
  if (!proj) return { error: messages.actionFailed };
  if (!(await canAccessDistrict(user, proj.districtId))) return { error: messages.permissionDenied };

  const { data: project } = await admin
    .from('projects')
    .select('physical_progress, financial_progress, status')
    .eq('id', input.projectId)
    .single();
  if (!project) return { error: messages.actionFailed };
  const p = project as { physical_progress: number; financial_progress: number; status: string };

  const physicalNew = Math.min(100, Math.max(0, Number(input.physicalNew) || 0));
  const financialNew = Math.min(100, Math.max(0, Number(input.financialNew) || 0));
  const physicalOld = Number(p.physical_progress) || 0;
  const financialOld = Number(p.financial_progress) || 0;
  const status = normalizeStatus(input.status ?? p.status);

  // TOs cannot lower physical progress without a reason.
  const drops = physicalNew < physicalOld;
  if (drops && user.role === 'technical_officer' && !input.reason?.trim()) {
    return { error: 'A reason is required when progress decreases.' };
  }

  // TO submissions need review; admin/PD apply immediately.
  const immediate = isAdminRole(user.role);
  const state = immediate ? 'approved' : 'pending';

  const { data: inserted, error } = await admin
    .from('progress_updates')
    .insert({
      project_id: input.projectId,
      physical_old: physicalOld,
      physical_new: physicalNew,
      financial_old: financialOld,
      financial_new: financialNew,
      status,
      remarks: [input.remarks?.trim(), input.reason?.trim() ? `Reason: ${input.reason.trim()}` : '']
        .filter(Boolean).join(' — ') || null,
      submitted_by: user.id,
      state,
      reviewed_by: immediate ? user.id : null,
      reviewed_at: immediate ? new Date().toISOString() : null,
    })
    .select('id')
    .single();
  if (error || !inserted) return { error: messages.actionFailed };

  if (immediate) {
    await admin.from('projects').update({
      physical_progress: physicalNew,
      financial_progress: financialNew,
      status,
      budget_utilised: Math.round(((financialNew / 100) * Number((project as { budget_allocated?: number }).budget_allocated ?? 0)) * 100) / 100,
    }).eq('id', input.projectId);
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_updated', {
    userId: user.id, email: user.email, ip, userAgent,
    details: `progress_update:${input.projectId}:${physicalOld}->${physicalNew}:${state}`,
  });
  await logActivity({
    projectId: input.projectId, districtId: proj.districtId, user,
    kind: 'progress',
    title: `${proj.code} progress ${physicalOld}% → ${physicalNew}%`,
    detail: immediate ? 'Applied immediately' : 'Pending review',
    link: `/admin/overview/projects/${input.projectId}`,
  });

  revalidatePath('/admin/overview');
  revalidatePath(`/admin/overview/projects/${input.projectId}`);
  revalidatePath(`/admin/overview/districts/${proj.name.toLowerCase().replace(/\s+/g, '-')}`);
  return { ok: true, updateId: (inserted as { id: string }).id, state };
}

export async function reviewProgressUpdate(input: {
  updateId: string;
  approve: boolean;
  comment?: string;
}): Promise<{ error?: string; ok?: true }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const { data: upd } = await admin
    .from('progress_updates')
    .select('id, project_id, state, physical_new, financial_new, status')
    .eq('id', input.updateId)
    .maybeSingle();
  if (!upd) return { error: messages.actionFailed };
  const u = upd as { project_id: string; state: string; physical_new: number; financial_new: number; status: string | null };
  if (u.state !== 'pending') return { error: 'This update was already reviewed.' };

  const proj = await projectDistrict(u.project_id);
  if (!proj) return { error: messages.actionFailed };
  if (!(await canApprove(user, proj.districtId))) return { error: messages.permissionDenied };

  const state = input.approve ? 'approved' : 'returned';
  await admin.from('progress_updates').update({
    state,
    reviewed_by: user.id,
    reviewed_at: new Date().toISOString(),
    review_comment: input.comment?.trim() || null,
  }).eq('id', input.updateId);

  if (input.approve) {
    const { data: project } = await admin
      .from('projects')
      .select('budget_allocated')
      .eq('id', u.project_id)
      .single();
    const allocated = Number((project as { budget_allocated?: number } | null)?.budget_allocated) || 0;
    await admin.from('projects').update({
      physical_progress: u.physical_new,
      financial_progress: u.financial_new,
      status: u.status ?? undefined,
      budget_utilised: Math.round(((Number(u.financial_new) / 100) * allocated) * 100) / 100,
    }).eq('id', u.project_id);
  }

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_updated', {
    userId: user.id, email: user.email, ip, userAgent,
    details: `progress_review:${input.updateId}:${state}`,
  });
  await logActivity({
    projectId: u.project_id, districtId: proj.districtId, user,
    kind: 'progress_review',
    title: `${proj.code} update ${state}`,
    detail: input.comment?.trim() || null,
    link: `/admin/overview/projects/${u.project_id}`,
  });

  revalidatePath('/admin/overview');
  revalidatePath(`/admin/overview/projects/${u.project_id}`);
  return { ok: true };
}

// -------------------------------------------------------------------- photos

export async function uploadProjectPhotos(input: {
  projectId: string;
  files: { name: string; type: string; data: string }[];
  captions?: Record<string, string>;
}): Promise<{ error?: string; ok?: true; uploaded?: number; photoIds?: string[] }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const proj = await projectDistrict(input.projectId);
  if (!proj) return { error: messages.actionFailed };
  if (!(await canAccessDistrict(user, proj.districtId))) return { error: messages.permissionDenied };

  const { count } = await admin
    .from('project_photos')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', input.projectId)
    .is('deleted_at', null);
  const existing = count ?? 0;
  if (existing + input.files.length > MAX_PHOTOS) {
    return { error: `Limit reached. This project allows ${MAX_PHOTOS} photos (${existing} used).` };
  }

  const uploadedIds: string[] = [];
  for (const file of input.files) {
    if (!PHOTO_TYPES.includes(file.type)) {
      return { error: `${file.name}: use JPG, PNG or WebP.` };
    }
    const bytes = Buffer.from(file.data, 'base64');
    if (bytes.length > MAX_PHOTO_BYTES) {
      return { error: `${file.name}: file exceeds 5 MB.` };
    }
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${input.projectId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await admin.storage
      .from(PHOTO_BUCKET)
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (upErr) return { error: `${file.name}: upload failed.` };

    const url = mediaUrl(path);
    const { data: row, error: insErr } = await admin
      .from('project_photos')
      .insert({
        project_id: input.projectId,
        url,
        thumb_url: url,
        path,
        caption: input.captions?.[file.name] ?? null,
        uploaded_by: user.id,
      })
      .select('id')
      .single();
    if (insErr || !row) {
      await admin.storage.from(PHOTO_BUCKET).remove([path]);
      if (insErr?.message?.includes('PHOTO_LIMIT')) {
        return { error: `Limit reached. This project allows ${MAX_PHOTOS} photos.` };
      }
      return { error: `${file.name}: could not save.` };
    }
    uploadedIds.push((row as { id: string }).id);
  }

  await logActivity({
    projectId: input.projectId, districtId: proj.districtId, user,
    kind: 'photo', title: `${proj.code}: ${input.files.length} photo${input.files.length === 1 ? '' : 's'} uploaded`,
    link: `/admin/overview/projects/${input.projectId}`,
  });
  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_updated', {
    userId: user.id, email: user.email, ip, userAgent,
    details: `photos_uploaded:${input.projectId}:${uploadedIds.length}`,
  });

  revalidatePath(`/admin/overview/projects/${input.projectId}`);
  revalidatePath('/admin/overview');
  return { ok: true, uploaded: uploadedIds.length, photoIds: uploadedIds };
}

export async function deleteProjectPhoto(photoId: string): Promise<{ error?: string; ok?: true }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const { data: photo } = await admin
    .from('project_photos')
    .select('id, project_id, path, is_cover')
    .eq('id', photoId)
    .is('deleted_at', null)
    .maybeSingle();
  if (!photo) return { error: messages.actionFailed };
  const ph = photo as { project_id: string; path: string | null; is_cover: boolean };

  const proj = await projectDistrict(ph.project_id);
  if (!proj) return { error: messages.actionFailed };
  if (!(await canAccessDistrict(user, proj.districtId))) return { error: messages.permissionDenied };

  await admin.from('project_photos').update({ deleted_at: new Date().toISOString() }).eq('id', photoId);
  if (ph.path) await admin.storage.from(PHOTO_BUCKET).remove([ph.path]);
  if (ph.is_cover) {
    await admin.from('projects').update({ cover_photo_id: null }).eq('id', ph.project_id);
    await admin.from('project_photos').update({ is_cover: false }).eq('project_id', ph.project_id);
  }

  await logActivity({
    projectId: ph.project_id, districtId: proj.districtId, user,
    kind: 'photo', title: `${proj.code}: photo deleted`,
    link: `/admin/overview/projects/${ph.project_id}`,
  });
  revalidatePath(`/admin/overview/projects/${ph.project_id}`);
  return { ok: true };
}

export async function setCoverPhoto(photoId: string): Promise<{ error?: string; ok?: true }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const { data: photo } = await admin
    .from('project_photos')
    .select('id, project_id')
    .eq('id', photoId)
    .is('deleted_at', null)
    .maybeSingle();
  if (!photo) return { error: messages.actionFailed };
  const ph = photo as { project_id: string };

  const proj = await projectDistrict(ph.project_id);
  if (!proj) return { error: messages.actionFailed };
  if (!(await canAccessDistrict(user, proj.districtId))) return { error: messages.permissionDenied };

  await admin.from('project_photos').update({ is_cover: false }).eq('project_id', ph.project_id);
  await admin.from('project_photos').update({ is_cover: true }).eq('id', photoId);
  await admin.from('projects').update({ cover_photo_id: photoId }).eq('id', ph.project_id);

  await logActivity({
    projectId: ph.project_id, districtId: proj.districtId, user,
    kind: 'photo', title: `${proj.code}: cover photo updated`,
    link: `/admin/overview/projects/${ph.project_id}`,
  });
  revalidatePath(`/admin/overview/projects/${ph.project_id}`);
  revalidatePath('/admin/overview');
  return { ok: true };
}

// ------------------------------------------------------------- district cover

export async function updateDistrictCover(input: {
  districtId: string;
  file: { name: string; type: string; data: string };
}): Promise<{ error?: string; ok?: true; url?: string }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const scope = districtScope(user);
  if (scope !== null && !(user.role === 'provincial_director')) {
    const { data: d } = await admin.from('districts').select('name').eq('id', input.districtId).maybeSingle();
    if (!d || !scope.includes((d as { name: string }).name)) {
      return { error: messages.permissionDenied };
    }
  }
  if (user.role === 'technical_officer') return { error: messages.permissionDenied };

  const file = input.file;
  if (!PHOTO_TYPES.includes(file.type)) return { error: 'Use a JPG, PNG or WebP image.' };
  const bytes = Buffer.from(file.data, 'base64');
  if (bytes.length > MAX_PHOTO_BYTES) return { error: 'Image must be 5 MB or smaller.' };

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `districts/${input.districtId}/cover-${Date.now()}.${ext}`;
  const { error: upErr } = await admin.storage
    .from(PHOTO_BUCKET)
    .upload(path, bytes, { contentType: file.type, upsert: false });
  if (upErr) return { error: 'Upload failed.' };

  const url = mediaUrl(path);
  await admin.from('districts').update({
    cover_image_url: url,
    cover_image_path: path,
  }).eq('id', input.districtId);

  const { ip, userAgent } = await requestMeta();
  await recordAuthEvent('account_updated', {
    userId: user.id, email: user.email, ip, userAgent,
    details: `district_cover:${input.districtId}`,
  });
  await logActivity({
    districtId: input.districtId, user,
    kind: 'district', title: 'District cover photo updated',
  });

  revalidatePath('/admin/overview');
  return { ok: true, url };
}

// -------------------------------------------------------------- project CRUD

export async function createProject(input: {
  name: string; code: string; districtId: string;
  contractor?: string; engineer?: string; projectType?: string;
  budgetAllocated?: number; startDate?: string; endDate?: string;
}): Promise<{ error?: string; ok?: true; id?: string }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  if (user.role === 'technical_officer') return { error: messages.permissionDenied };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };
  if (!(await canAccessDistrict(user, input.districtId))) return { error: messages.permissionDenied };
  if (!input.name.trim() || !input.code.trim()) return { error: 'Name and code are required.' };

  const { data, error } = await admin.from('projects').insert({
    name: input.name.trim(),
    code: input.code.trim().toUpperCase(),
    district_id: input.districtId,
    contractor: input.contractor?.trim() || null,
    engineer: input.engineer?.trim() || null,
    project_type: input.projectType?.trim() || null,
    budget_allocated: Number(input.budgetAllocated) || 0,
    budget_utilised: 0,
    physical_progress: 0,
    financial_progress: 0,
    status: 'monitoring',
    start_date: input.startDate || null,
    end_date: input.endDate || null,
    created_by: user.id,
  }).select('id').single();
  if (error || !data) {
    return { error: error?.message?.includes('duplicate') ? 'A project with this code already exists.' : messages.actionFailed };
  }

  await logActivity({
    projectId: (data as { id: string }).id, districtId: input.districtId, user,
    kind: 'project', title: `Project registered: ${input.name.trim()}`,
    link: `/admin/overview/projects/${(data as { id: string }).id}`,
  });
  revalidatePath('/admin/overview');
  return { ok: true, id: (data as { id: string }).id };
}

export async function updateProject(input: {
  projectId: string;
  name?: string; contractor?: string; engineer?: string; projectType?: string;
  budgetAllocated?: number; startDate?: string; endDate?: string; status?: string;
}): Promise<{ error?: string; ok?: true }> {
  const user = await actor();
  if (!user) return { error: messages.sessionExpired };
  if (user.role === 'technical_officer') return { error: messages.permissionDenied };
  const admin = createAdminClient();
  if (!admin) return { error: messages.actionFailed };

  const proj = await projectDistrict(input.projectId);
  if (!proj) return { error: messages.actionFailed };
  if (!(await canAccessDistrict(user, proj.districtId))) return { error: messages.permissionDenied };

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.contractor !== undefined) patch.contractor = input.contractor.trim() || null;
  if (input.engineer !== undefined) patch.engineer = input.engineer.trim() || null;
  if (input.projectType !== undefined) patch.project_type = input.projectType.trim() || null;
  if (input.budgetAllocated !== undefined) patch.budget_allocated = Number(input.budgetAllocated) || 0;
  if (input.startDate !== undefined) patch.start_date = input.startDate || null;
  if (input.endDate !== undefined) patch.end_date = input.endDate || null;
  if (input.status !== undefined) patch.status = normalizeStatus(input.status);

  const { error } = await admin.from('projects').update(patch).eq('id', input.projectId);
  if (error) return { error: messages.actionFailed };

  await logActivity({
    projectId: input.projectId, districtId: proj.districtId, user,
    kind: 'project', title: `${proj.code} details updated`,
    link: `/admin/overview/projects/${input.projectId}`,
  });
  revalidatePath(`/admin/overview/projects/${input.projectId}`);
  revalidatePath('/admin/overview');
  return { ok: true };
}
