import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { getDistrictBySlug, listDistricts } from '@/lib/monitoring/queries';
import { DistrictPageClient } from '@/components/monitoring/DistrictPageClient';
import { districtScope } from '@/lib/monitoring/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ districtSlug: string }> }): Promise<Metadata> {
  const { districtSlug } = await params;
  const district = await getDistrictBySlug(districtSlug);
  return { title: district ? `${district.name} District` : 'District' };
}

export default async function DistrictPage({ params }: { params: Promise<{ districtSlug: string }> }) {
  const { districtSlug } = await params;
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const basePath = user.role === 'technical_officer' ? '/officer' : '/admin';

  const district = await getDistrictBySlug(districtSlug);
  if (!district) notFound();

  return <DistrictPageClient district={district} user={user} basePath={basePath} />;
}
