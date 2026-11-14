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

  // Role scoping: only PD sees every district; others only their own.
  const scope = districtScope(user);
  const districtNames = scope === null ? null : (await listDistricts()).filter((d) => scope.includes(d.name)).map((d) => d.name);
  if (districtNames !== null && !districtNames.includes(district.name)) {
    return (
      <div className="card-modern mx-auto max-w-lg p-10 text-center">
        <h1 className="font-heading text-lg font-bold text-portal-ink">Access restricted</h1>
        <p className="mt-2 text-xs text-portal-subtext">
          You can only view your own district&apos;s projects.
        </p>
      </div>
    );
  }

  return <DistrictPageClient district={district} user={user} basePath={basePath} />;
}
