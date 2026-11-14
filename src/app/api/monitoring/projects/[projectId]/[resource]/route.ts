import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import {
  countPhotos, listDocuments, listMilestones, listPhotos,
  listProgressUpdates,
} from '@/lib/monitoring/queries';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ projectId: string; resource: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { projectId, resource } = await params;

  switch (resource) {
    case 'photos': {
      const [photos, count] = await Promise.all([listPhotos(projectId), countPhotos(projectId)]);
      return NextResponse.json({ photos, count });
    }
    case 'updates':
      return NextResponse.json({ updates: await listProgressUpdates(projectId) });
    case 'milestones':
      return NextResponse.json({ milestones: await listMilestones(projectId) });
    case 'documents':
      return NextResponse.json({ documents: await listDocuments(projectId) });
    case 'activity': {
      const admin = createAdminClient();
      if (!admin) return NextResponse.json({ events: [] });
      const url = new URL(_request.url);
      const project = url.searchParams.get('project');
      let q = admin
        .from('activity_events')
        .select('id, title, actor_name, created_at')
        .order('created_at', { ascending: false })
        .limit(20);
      if (project) q = q.eq('project_id', project);
      const { data } = await q;
      return NextResponse.json({ events: data ?? [] });
    }
    default:
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}
