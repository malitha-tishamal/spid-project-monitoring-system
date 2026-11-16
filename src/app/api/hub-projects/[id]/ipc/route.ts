import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { ROLE_LABEL } from '@/lib/auth/roles';
import { addProjectIPC, type IPCEntry } from '@/lib/data/district-hub-store';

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
    const { ipcNumber, amount, status, certifiedDate, paidDate, voucherNumber, verifiedBy, remarks } = body;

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
