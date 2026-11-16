import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  CalendarClock,
  Camera,
  FileClock,
  FileText,
  FolderKanban,
  MapPin,
  PenTool,
  ShieldCheck,
  UploadCloud,
  Video,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar, type ProgressTone } from '@/components/ui/ProgressBar';
import { StatCard } from '@/components/ui/StatCard';
import { DistrictCommandCards } from '@/components/monitoring/DistrictCommandCards';
import { getSessionUser } from '@/lib/auth/session';
import {
  ASSET_UPLOADS,
  OFFICER_PROJECTS,
  OFFICER_SCHEDULE,
  type AssetUpload,
} from '@/lib/data/dashboard';

export const metadata: Metadata = {
  title: 'Field Operations',
};

export const dynamic = 'force-dynamic';

const STATUS_TONE: Record<string, BadgeTone> = {
  'On track': 'success',
  Monitoring: 'info',
  Attention: 'danger',
};

const ASSET_ICON: Record<AssetUpload['type'], LucideIcon> = {
  Photo: Camera,
  Drone: Video,
  Report: FileText,
  Drawing: PenTool,
};

const QUICK_ACTIONS: { label: string; icon: LucideIcon }[] = [
  { label: 'Upload digital assets', icon: UploadCloud },
  { label: 'Submit site report', icon: FileText },
  { label: 'Log site visit', icon: MapPin },
  { label: 'Request engineer support', icon: Wrench },
];

function progressTone(status: string): ProgressTone {
  if (status === 'Attention') return 'danger';
  if (status === 'Monitoring') return 'warning';
  return 'secondary';
}

export default async function OfficerDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-portal-ink tracking-tight sm:text-[28px]">
            Staff Dashboard
          </h1>
          <p className="mt-1 max-w-[620px] text-xs text-portal-subtext leading-relaxed sm:text-[13px]">
            Welcome to your SPID Staff Portal. Locate assigned works, upload verified field evidence, and monitor progress efficiently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3.5 py-1.5 text-xs font-bold text-primary-700 shadow-sm dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-300">
            <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
            {user.designation.includes('DEO') ? user.designation.split('—').pop()?.trim() : 'Matara DEO'}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-portal-line bg-white px-3.5 py-1.5 text-xs font-bold text-portal-subtext shadow-sm dark:bg-portal-surface">
            <CalendarClock className="h-3.5 w-3.5 text-portal-muted" strokeWidth={2} />
            Week 46 · 2026
          </span>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned Projects"
          value="6"
          detail="4 active · 2 in close-out"
          delta="2 due this week"
          deltaTone="flat"
          icon={<FolderKanban className="h-4 w-4" strokeWidth={1.8} />}
          accent="primary"
        />
        <StatCard
          label="Site Visits Due"
          value="3"
          detail="Within the next 7 days"
          delta="1 overdue"
          deltaTone="down"
          icon={<CalendarClock className="h-4 w-4" strokeWidth={1.8} />}
          accent="tertiary"
        />
        <StatCard
          label="Assets Uploaded"
          value="24"
          detail="November 2026 · 18 verified"
          delta="+6 this week"
          icon={<UploadCloud className="h-4 w-4" strokeWidth={1.8} />}
          accent="secondary"
        />
        <StatCard
          label="Reports Pending"
          value="2"
          detail="Weekly field report due 13 Nov"
          delta="Action required"
          deltaTone="down"
          icon={<FileClock className="h-4 w-4" strokeWidth={1.8} />}
          accent="danger"
        />
      </section>

      {/* District Command Hubs (Created by PD - Galle, Matara, Hambantota) */}
      <DistrictCommandCards user={user} basePath="/officer" />

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel
          title="My Project Portfolio"
          subtitle="Assigned works across the Southern Province"
          className="xl:col-span-2"
          action={
            <Badge tone="primary" dot={false}>
              6 projects
            </Badge>
          }
        >
          <div className="grid gap-3.5 sm:grid-cols-2">
            {OFFICER_PROJECTS.map((project) => (
              <article
                key={project.code}
                className="card-modern p-4 transition-all hover:shadow-lift"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-portal-canvas px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-portal-muted">
                    {project.code} · {project.district}
                  </span>
                  <Badge tone={STATUS_TONE[project.status]}>{project.status}</Badge>
                </div>
                <h3 className="mt-2.5 font-heading text-sm font-bold leading-snug text-portal-ink">
                  {project.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-portal-subtext">
                  {project.milestone}
                </p>
                <div className="mt-3.5 flex items-center justify-between text-xs font-semibold text-portal-subtext">
                  <span>Progress</span>
                  <span className="font-bold text-portal-ink">{project.progress}%</span>
                </div>
                <ProgressBar
                  value={project.progress}
                  tone={progressTone(project.status)}
                  className="mt-1.5"
                  label={`${project.name} progress`}
                />
                <div className="mt-3.5 flex items-center gap-1.5 border-t border-portal-line pt-2.5 text-xs text-portal-muted">
                  <CalendarClock className="h-3.5 w-3.5" strokeWidth={2} />
                  Target milestone · {project.due}
                </div>
              </article>
            ))}
          </div>
        </Panel>

        <Panel
          title="Today's Schedule"
          subtitle="Thursday · 12 November 2026"
          action={
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-neutral-400">
              4 items
            </span>
          }
        >
          <ol className="relative ml-1 space-y-5 border-l border-portal-line pl-5">
            {OFFICER_SCHEDULE.map((item) => (
              <li key={item.time} className="relative">
                <span
                  className="absolute -left-[25px] top-1 h-2 w-2 border-2 border-white ring-1 ring-primary-300"
                  style={{ backgroundColor: 'var(--color-primary-600)' }}
                  aria-hidden="true"
                />
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-mono text-[10px] font-medium text-primary-700">
                    {item.time}
                  </p>
                  <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-neutral-400">
                    {item.type}
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px] font-medium leading-snug text-portal-ink">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[10px] text-neutral-500">{item.place}</p>
              </li>
            ))}
          </ol>
          <div className="mt-5 border-t border-portal-line pt-3">
            <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.08em] text-neutral-400">
              GPS-tagged evidence is required for every inspection log.
            </p>
          </div>
        </Panel>
      </section>

      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <Panel
          title="Recent Digital Asset Uploads"
          subtitle="Evidence attached to your assigned works"
          className="xl:col-span-2"
          bodyClassName="p-0"
          action={
            <Badge tone="success" dot={false}>
              24 this month
            </Badge>
          }
        >
          <ul className="divide-y divide-portal-line sm:hidden">
            {ASSET_UPLOADS.map((asset) => {
              const Icon = ASSET_ICON[asset.type];
              return (
                <li key={asset.name} className="flex items-start gap-2.5 px-3.5 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary-600">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-medium text-portal-ink">
                      {asset.name}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[8px] uppercase tracking-[0.06em] text-neutral-400">
                      {asset.project} · {asset.type} · {asset.size}
                    </p>
                    <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.06em] text-neutral-400">
                      Uploaded {asset.uploaded}
                    </p>
                  </div>
                  <Badge tone={asset.status === 'Verified' ? 'success' : 'warning'}>
                    {asset.status}
                  </Badge>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
            <table className="official-table w-full min-w-[520px]">
              <thead className="bg-portal-input">
                <tr>
                  <th>Asset</th>
                  <th>Project</th>
                  <th>Type</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {ASSET_UPLOADS.map((asset) => {
                  const Icon = ASSET_ICON[asset.type];
                  return (
                    <tr key={asset.name} className="hover:bg-primary-50/40">
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary-600">
                            <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-[250px] truncate font-medium text-portal-ink">
                              {asset.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.06em] text-neutral-400">
                              {asset.uploaded}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-neutral-600">{asset.project}</td>
                      <td className="whitespace-nowrap">
                        <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-neutral-600">
                          {asset.type}
                        </span>
                        <span className="mt-0.5 block font-mono text-[8px] text-neutral-400">
                          {asset.size}
                        </span>
                      </td>
                      <td>
                        <Badge tone={asset.status === 'Verified' ? 'success' : 'warning'}>
                          {asset.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel
            title="Quick Actions"
            subtitle="Field modules arriving in Phase 2"
            bodyClassName="p-3.5"
          >
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon;
                return (
                  <div
                    key={action.label}
                    aria-disabled="true"
                    title="Available in a future release"
                    className="border border-portal-line bg-white p-3 opacity-80"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary-50 text-primary-600">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </span>
                    <p className="mt-2.5 text-[10.5px] font-medium leading-snug text-portal-ink">
                      {action.label}
                    </p>
                    <p className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-neutral-400">
                      Phase 2
                    </p>
                  </div>
                );
              })}
            </div>
          </Panel>

          <section className="border border-secondary-200 bg-secondary-50/60 shadow-card">
            <div className="flex items-start gap-3 p-4">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-secondary-700"
                strokeWidth={1.8}
              />
              <div>
                <h3 className="font-heading text-[12.5px] font-semibold text-portal-ink">
                  Field Data Standard
                </h3>
                <p className="mt-1.5 text-[10px] leading-relaxed text-neutral-600">
                  Photographs must be geo-tagged and date-stamped. Drone captures
                  require prior district clearance. Uploads synchronise to the
                  provincial vault within 24 hours.
                </p>
                <p className="mt-2.5 border-t border-secondary-200/70 pt-2 font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                  Circular No. SPID/ICT/2026/04
                </p>
              </div>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
