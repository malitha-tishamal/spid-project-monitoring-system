import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { isAdminRole } from '@/lib/auth/roles';
import {
  getYearCards,
  addYearCard,
  updateYearCard,
  deleteYearCard,
} from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const district = url.searchParams.get('district') ?? undefined;
  const cards = getYearCards(district);
  return NextResponse.json({ cards });
}

function canManageCards(role: string): boolean {
  return isAdminRole(role as any) || role === 'technical_officer';
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // PD, Admin, and TO can add year cards
  if (!canManageCards(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to add year cards' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { districtSlug, year, title, description, coverImageUrl, allocatedBudget, schemesCount } = body;

    if (!districtSlug || !year) {
      return NextResponse.json({ error: 'districtSlug and year are required' }, { status: 400 });
    }

    const created = addYearCard({
      districtSlug,
      year: Number(year),
      title,
      description,
      coverImageUrl,
      allocatedBudget,
      schemesCount: schemesCount ? Number(schemesCount) : undefined,
      createdBy: user.role === 'provincial_director' ? 'PD' : user.role === 'technical_officer' ? 'TO' : 'Admin',
    });

    return NextResponse.json({ ok: true, card: created }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canManageCards(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to edit year cards' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { id, updates } = body;
    if (!id || !updates) {
      return NextResponse.json({ error: 'id and updates are required' }, { status: 400 });
    }

    const updated = updateYearCard(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Card not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, card: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canManageCards(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to delete year cards' },
      { status: 403 }
    );
  }

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id parameter is required' }, { status: 400 });
    }

    const deleted = deleteYearCard(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Card not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
