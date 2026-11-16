import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { ROLE_LABEL } from '@/lib/auth/roles';
import { updateProjectBOQ, type BOQComponent } from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function PUT(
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
    const boqComponents = body.boqComponents as BOQComponent[];

    if (!Array.isArray(boqComponents)) {
      return NextResponse.json({ error: 'boqComponents array is required' }, { status: 400 });
    }

    const updated = updateProjectBOQ(id, boqComponents, {
      name: user.fullName || 'Technical Officer',
      role: ROLE_LABEL[user.role] || user.role,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update BOQ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
