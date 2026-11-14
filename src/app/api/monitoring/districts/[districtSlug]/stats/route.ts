import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { getDistrictBySlug } from '@/lib/monitoring/queries';
import { districtScope, normalizeStatus, ACTIVE_STATUSES } from '@/lib/monitoring/types';
import { listDistricts } from '@/lib/monitoring/queries';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ districtSlug: string }> }) {
  const { districtSlug } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const district = await getDistrictBySlug(districtSlug);
  if (!district) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const scope = districtScope(user);
  if (scope !== null) {
    const allowed = (await listDistricts()).filter((d) => scope.includes(d.name)).map((d) => d.name);
    if (!allowed.includes(district.name)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  const { data } = await admin
    .from('projects')
    .select('status, budget_allocated, budget_utilised, physical_progress')
    .eq('district_id', district.id)
    .is('deleted_at', null);
  const rows = (data ?? []) as { status: string; budget_allocated: number; budget_utilised: number; physical_progress: number }[];
  const allocated = rows.reduce((s, r) => s + (Number(r.budget_allocated) || 0), 0);
  const utilised = rows.reduce((s, r) => s + (Number(r.budget_utilised) || 0), 0);
  const active = rows.filter((r) => ACTIVE_STATUSES.includes(normalizeStatus(r.status))).length;
  const delayed = rows.filter((r) => normalizeStatus(r.status) === 'delayed').length;

  const { count: pendingReports } = await admin
    .from('progress_updates')
    .select('id', { count: 'exact', head: true })
    .eq('state', 'pending');

  return NextResponse.json({
    total: rows.length,
    active,
    delayed,
    allocated,
    utilised,
    pendingReports: pendingReports ?? 0,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
