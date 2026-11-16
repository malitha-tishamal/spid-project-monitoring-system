import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getSessionUser } from '@/lib/auth/session';
import { isAdminRole } from '@/lib/auth/roles';
import { updateDistrictCard, updateYearCard } from '@/lib/data/district-hub-store';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isAdminRole(user.role) && user.role !== 'technical_officer') {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to upload photos' },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const districtId = formData.get('districtId') as string | null;
    const yearCardId = formData.get('yearCardId') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds maximum limit of 10MB' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload a JPG, PNG, or WebP image.' },
        { status: 400 }
      );
    }

    // Determine extension
    let ext = 'webp';
    if (file.type === 'image/jpeg') ext = 'jpg';
    else if (file.type === 'image/png') ext = 'png';
    else if (file.type === 'image/gif') ext = 'gif';

    const safeSlug = (districtId || yearCardId || 'thumb').replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `img-${safeSlug}-${Date.now()}.${ext}`;

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const filePath = path.join(uploadsDir, filename);
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    fs.writeFileSync(filePath, buffer);

    const publicUrl = `/uploads/${filename}`;

    // Update stores if IDs provided
    if (districtId) {
      updateDistrictCard(districtId, { coverImageUrl: publicUrl });
    }
    if (yearCardId) {
      updateYearCard(yearCardId, { coverImageUrl: publicUrl });
    }

    return NextResponse.json({
      ok: true,
      url: publicUrl,
      filename,
      size: file.size,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Upload failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
