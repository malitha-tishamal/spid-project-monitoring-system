import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { listProjects } from '@/lib/monitoring/queries';
import { normalizeStatus, type ProjectStatus } from '@/lib/monitoring/types';
import { getHubProjects } from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(request.url);
  const { projects, total } = await listProjects({
    user,
    districtId: url.searchParams.get('district') ?? undefined,
    status: url.searchParams.get('status') === 'all' ? undefined : (url.searchParams.get('status') as ProjectStatus | null) ?? undefined,
    query: url.searchParams.get('q') ?? undefined,
    sort: (url.searchParams.get('sort') as 'progress' | 'budget' | 'updated' | null) ?? 'updated',
    limit: Number(url.searchParams.get('limit')) || undefined,
    offset: (Number(url.searchParams.get('page')) || 0) * (Number(url.searchParams.get('limit')) || 12),
  });

  if (projects.length === 0) {
    const districtParam = url.searchParams.get('district');
    const hubList = getHubProjects({
      districtSlug: districtParam ?? undefined,
      status: url.searchParams.get('status') === 'all' ? undefined : url.searchParams.get('status') ?? undefined,
      query: url.searchParams.get('q') ?? undefined,
    });
    const converted = hubList.map((hp) => ({
      id: hp.id,
      code: hp.code,
      name: hp.name,
      districtId: hp.districtSlug,
      districtSlug: hp.districtSlug,
      districtName: hp.districtName,
      districtShortCode: hp.districtSlug.slice(0, 3).toUpperCase(),
      contractor: hp.contractor,
      engineer: hp.engineer,
      projectType: hp.projectType,
      budgetAllocated: hp.budgetAllocated,
      budgetUtilised: hp.budgetUtilised,
      physicalProgress: hp.physicalProgress,
      financialProgress: hp.financialProgress,
      status: normalizeStatus(hp.status),
      coverPhotoUrl: hp.coverPhotoUrl ?? null,
      startDate: hp.startDate,
      endDate: hp.endDate,
      updatedAt: hp.updatedAt,
      createdAt: hp.createdAt,
      photoCount: 1,
    }));
    return NextResponse.json({ projects: converted, total: converted.length }, { headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({ projects, total }, { headers: { 'Cache-Control': 'no-store' } });
}
