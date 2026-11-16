import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import {
  addProjectSiteOrder,
  updateProjectSiteOrder,
  deleteProjectSiteOrder,
  type SiteOrderDirective,
} from '@/lib/data/district-hub-store';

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
    const { referenceNo, title, badge, date, signatory } = body;

    if (!referenceNo || !title) {
      return NextResponse.json({ error: 'referenceNo and title are required' }, { status: 400 });
    }

    const updated = addProjectSiteOrder(id, {
      referenceNo,
      title,
      badge: badge || 'ISSUED TO CONTRACTOR',
      date: date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      signatory: signatory || `Recorded by: ${user.fullName}`,
      detail: body.detail || title,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add directive';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
    const { orderId, updates } = body;

    if (!orderId || !updates) {
      return NextResponse.json({ error: 'orderId and updates are required' }, { status: 400 });
    }

    const updated = updateProjectSiteOrder(id, orderId, updates);

    if (!updated) {
      return NextResponse.json({ error: 'Project or directive not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update directive';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const url = new URL(request.url);
  const orderId = url.searchParams.get('orderId');

  if (!orderId) {
    return NextResponse.json({ error: 'orderId query parameter is required' }, { status: 400 });
  }

  try {
    const updated = deleteProjectSiteOrder(id, orderId);

    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete directive';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
