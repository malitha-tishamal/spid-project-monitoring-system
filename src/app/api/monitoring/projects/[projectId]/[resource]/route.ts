import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import {
  countPhotos, listDocuments, listMilestones, listPhotos,
  listProgressUpdates,
} from '@/lib/monitoring/queries';
import { getProjectProgressLogs } from '@/lib/data/district-hub-store';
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
    case 'updates': {
      const updates = await listProgressUpdates(projectId);
      if (updates.length > 0) return NextResponse.json({ updates });
      const logs = getProjectProgressLogs(projectId);
      const converted = logs.map((l) => ({
        id: l.id,
        projectId: l.projectId,
        physicalOld: 0,
        physicalNew: l.physicalProgress,
        financialOld: 0,
        financialNew: l.financialProgress,
        status: l.status,
        remarks: l.remarks,
        submittedByName: l.submittedByName,
        state: 'approved' as const,
        reviewComment: null,
        reviewedAt: l.createdAt,
        createdAt: l.createdAt,
      }));
      return NextResponse.json({ updates: converted });
    }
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
