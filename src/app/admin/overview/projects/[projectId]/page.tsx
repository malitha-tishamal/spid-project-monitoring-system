import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { getProject } from '@/lib/monitoring/queries';
import { ProjectPageClient } from '@/components/monitoring/ProjectPageClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Project' };

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const basePath = user.role === 'technical_officer' ? '/officer' : '/admin';
  const project = await getProject(projectId, user);
  if (!project) notFound();
  return <ProjectPageClient project={project} user={user} basePath={basePath} />;
}
