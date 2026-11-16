import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { toggleProjectCompliance } from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const { complianceId } = body;
    if (!complianceId) {
      return NextResponse.json({ error: 'complianceId is required' }, { status: 400 });
    }

    const updated = toggleProjectCompliance(id, complianceId);
    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update compliance';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
