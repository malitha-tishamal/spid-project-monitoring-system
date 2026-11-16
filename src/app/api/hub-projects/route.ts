import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { isAdminRole } from '@/lib/auth/roles';
import {
  getHubProjects,
  addHubProject,
  updateHubProject,
  deleteHubProject,
  getHubProjectById,
} from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const districtSlug = url.searchParams.get('district') ?? undefined;
  const yearStr = url.searchParams.get('year');
  const year = yearStr ? Number(yearStr) : undefined;
  const status = url.searchParams.get('status') ?? undefined;
  const query = url.searchParams.get('q') ?? undefined;
  const id = url.searchParams.get('id');

  if (id) {
    const project = getHubProjectById(id);
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    return NextResponse.json({ project });
  }

  const projects = getHubProjects({ districtSlug, year, status, query });
  return NextResponse.json({ projects, total: projects.length });
}

function canManageProjects(role: string): boolean {
  return isAdminRole(role as any) || role === 'technical_officer';
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canManageProjects(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to add projects' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { code, name, districtSlug, year, contractor, engineer, projectType, budgetAllocated, startDate, endDate, status } = body;

    if (!code || !name || !districtSlug || !year) {
      return NextResponse.json({ error: 'code, name, districtSlug, and year are required' }, { status: 400 });
    }

    const created = addHubProject({
      code,
      name,
      districtSlug,
      year: Number(year),
      contractor: contractor || 'Unassigned',
      engineer: engineer || 'Unassigned',
      projectType: projectType || 'Irrigation',
      budgetAllocated: Number(budgetAllocated) || 0,
      startDate,
      endDate,
      status,
      createdBy: user.fullName || user.role,
    });

    return NextResponse.json({ ok: true, project: created }, { status: 201 });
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

  if (!canManageProjects(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to edit projects' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { id, updates } = body;
    if (!id || !updates) {
      return NextResponse.json({ error: 'id and updates are required' }, { status: 400 });
    }

    const updated = updateHubProject(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, project: updated });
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

  if (!canManageProjects(user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to delete projects' },
      { status: 403 }
    );
  }

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id parameter is required' }, { status: 400 });
    }

    const deleted = deleteHubProject(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
