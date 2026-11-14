import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getOverviewSummary } from '@/lib/monitoring/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const summary = await getOverviewSummary(user);
  if (!summary) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  return NextResponse.json(summary, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
