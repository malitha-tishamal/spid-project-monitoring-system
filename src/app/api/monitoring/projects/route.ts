import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { listProjects } from '@/lib/monitoring/queries';
import { normalizeStatus, type ProjectStatus } from '@/lib/monitoring/types';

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
  return NextResponse.json({ projects, total }, { headers: { 'Cache-Control': 'no-store' } });
}
