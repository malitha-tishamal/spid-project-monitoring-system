import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { getDistrictBySlug, listDistricts } from '@/lib/monitoring/queries';
import { DistrictPageClient } from '@/components/monitoring/DistrictPageClient';
import { districtScope } from '@/lib/monitoring/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'District' };

export default async function OfficerDistrictPage({ params }: { params: Promise<{ districtSlug: string }> }) {
  const { districtSlug } = await params;
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const district = await getDistrictBySlug(districtSlug);
  if (!district) notFound();

  const scope = districtScope(user);
  if (scope !== null) {
    const allowed = (await listDistricts()).filter((d) => scope.includes(d.name)).map((d) => d.name);
    if (!allowed.includes(district.name)) notFound();
  }

  return <DistrictPageClient district={district} user={user} basePath="/officer" />;
}
