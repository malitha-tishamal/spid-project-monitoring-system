import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { getDistrictBySlug } from '@/lib/monitoring/queries';
import { districtScope, normalizeStatus, ACTIVE_STATUSES } from '@/lib/monitoring/types';
import { listDistricts } from '@/lib/monitoring/queries';
import { getHubProjects } from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ districtSlug: string }> }) {
  const { districtSlug } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const district = await getDistrictBySlug(districtSlug);
  if (!district) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const admin = createAdminClient();
  let rows: { status: string; budget_allocated: number; budget_utilised: number; physical_progress: number }[] = [];
  if (admin) {
    const { data } = await admin
      .from('projects')
      .select('status, budget_allocated, budget_utilised, physical_progress')
      .eq('district_id', district.id)
      .is('deleted_at', null);
    rows = (data ?? []) as typeof rows;
  }

  if (rows.length === 0) {
    const hubList = getHubProjects({ districtSlug: district.slug });
    const hubAlloc = hubList.reduce((s, r) => s + r.budgetAllocated, 0);
    const hubUtil = hubList.reduce((s, r) => s + r.budgetUtilised, 0);
    const hubActive = hubList.filter((r) => r.status !== 'completed').length;
    const hubDelayed = hubList.filter((r) => r.status === 'delayed').length;
    return NextResponse.json({
      total: hubList.length,
      active: hubActive,
      delayed: hubDelayed,
      allocated: hubAlloc,
      utilised: hubUtil,
      pendingReports: 0,
    }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const allocated = rows.reduce((s, r) => s + (Number(r.budget_allocated) || 0), 0);
  const utilised = rows.reduce((s, r) => s + (Number(r.budget_utilised) || 0), 0);
  const active = rows.filter((r) => ACTIVE_STATUSES.includes(normalizeStatus(r.status))).length;
  const delayed = rows.filter((r) => normalizeStatus(r.status) === 'delayed').length;

  let pendingReports = 0;
  if (admin) {
    const { count } = await admin
      .from('progress_updates')
      .select('id', { count: 'exact', head: true })
      .eq('state', 'pending');
    pendingReports = count ?? 0;
  }

  return NextResponse.json({
    total: rows.length,
    active,
    delayed,
    allocated,
    utilised,
    pendingReports,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
