import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { isAdminRole } from '@/lib/auth/roles';
import { districtSlug, visibleDistricts } from '@/lib/org';
import { getDistrictCards, updateDistrictCard } from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const allowed = new Set(visibleDistricts(user.role, user.district).map(districtSlug));
  const cards = getDistrictCards().filter((card) => allowed.has(districtSlug(card.slug)));
  return NextResponse.json({ cards });
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Only PD and Admin can manage/edit district cards
  if (!isAdminRole(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Only Provincial Director and Administrators can edit district cards' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { id, updates } = body;
    if (!id || !updates) {
      return NextResponse.json({ error: 'Missing id or updates' }, { status: 400 });
    }

    const updated = updateDistrictCard(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Card not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, card: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
