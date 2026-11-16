import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { recordProjectDataEntry, getProjectProgressLogs } from '@/lib/data/district-hub-store';
import { ROLE_LABEL } from '@/lib/auth/roles';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const logs = getProjectProgressLogs(id);
  return NextResponse.json({ logs });
}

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
    const { physicalProgress, financialProgress, status, remarks } = body;

    if (physicalProgress === undefined && financialProgress === undefined && !remarks && !status) {
      return NextResponse.json({ error: 'No data entry values provided' }, { status: 400 });
    }

    const result = recordProjectDataEntry({
      projectId: id,
      physicalProgress: Number(physicalProgress) || 0,
      financialProgress: financialProgress !== undefined ? Number(financialProgress) : undefined,
      status,
      remarks: remarks || '',
      submittedBy: user.id,
      submittedByName: user.fullName || 'Technical Staff',
      role: ROLE_LABEL[user.role] || user.role,
    });

    if (!result) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: result.project, log: result.log });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
