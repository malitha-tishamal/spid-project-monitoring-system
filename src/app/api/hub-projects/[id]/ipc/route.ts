import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { ROLE_LABEL } from '@/lib/auth/roles';
import { addProjectIPC, updateProjectIPC, deleteProjectIPC, type IPCEntry } from '@/lib/data/district-hub-store';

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
    const { ipcNumber, amount, status, certifiedDate, paidDate, voucherNumber, voucherImageUrl, verifiedBy, remarks } = body;

    if (!ipcNumber || !amount) {
      return NextResponse.json({ error: 'ipcNumber and amount are required' }, { status: 400 });
    }

    const updated = addProjectIPC(
      id,
      {
        ipcNumber,
        amount: Number(amount) || 0,
        status: status || 'UNDER DE REVIEW',
        certifiedDate: certifiedDate || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        paidDate,
        voucherNumber,
        voucherImageUrl,
        verifiedBy: verifiedBy || `${user.fullName} (${ROLE_LABEL[user.role] || user.role})`,
        remarks,
      },
      {
        name: user.fullName || 'Engineer',
        role: ROLE_LABEL[user.role] || user.role,
      }
    );

    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add IPC bill';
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
    const { ipcId, updates } = body;

    if (!ipcId || !updates) {
      return NextResponse.json({ error: 'ipcId and updates are required' }, { status: 400 });
    }

    const updated = updateProjectIPC(id, ipcId, updates, {
      name: user.fullName || 'Engineer',
      role: ROLE_LABEL[user.role] || user.role,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Project or IPC not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update IPC bill';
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
  const ipcId = url.searchParams.get('ipcId');

  if (!ipcId) {
    return NextResponse.json({ error: 'ipcId query parameter is required' }, { status: 400 });
  }

  try {
    const updated = deleteProjectIPC(id, ipcId, {
      name: user.fullName || 'Engineer',
      role: ROLE_LABEL[user.role] || user.role,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete IPC';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
