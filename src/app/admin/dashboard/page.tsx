import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Database,
  FolderKanban,
  HardHat,
  Landmark,
  ShieldCheck,
  UploadCloud,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { BudgetChart } from '@/components/portal/BudgetChart';
import { StatusDonut } from '@/components/portal/StatusDonut';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar, type ProgressTone } from '@/components/ui/ProgressBar';
import { StatCard } from '@/components/ui/StatCard';
import {
  ACTIVITY,
  ADMIN_PROJECTS,
  BUDGET_BY_DISTRICT,
  DISTRICT_HUBS,
  PROJECT_STATUS,
  type ActivityItem,
} from '@/lib/data/dashboard';
import { countPendingProfiles } from '@/lib/users';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Provincial Overview',
};

const STATUS_TONE: Record<string, BadgeTone> = {
  'On track': 'success',
  Monitoring: 'info',
  'Near completion': 'primary',
  Delayed: 'danger',
};

const ACTIVITY_ICON: Record<ActivityItem['kind'], LucideIcon> = {
  asset: UploadCloud,
  inspection: ClipboardCheck,
  approval: ShieldCheck,
  account: UserPlus,
};

const ACTIVITY_TONE: Record<ActivityItem['kind'], string> = {
  asset: 'bg-tertiary-50 text-tertiary-600',
  inspection: 'bg-primary-50 text-primary-600',
  approval: 'bg-secondary-50 text-secondary-600',
  account: 'bg-neutral-100 text-neutral-600',
};

function utilisationTone(value: number): ProgressTone {
  if (value >= 70) return 'secondary';
  if (value >= 60) return 'primary';
  return 'warning';
}

export default async function AdminDashboardPage() {
  const pendingCount = await countPendingProfiles();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-portal-ink tracking-tight sm:text-[28px]">
            Provincial Overview
          </h1>
          <p className="mt-1 max-w-[620px] text-xs text-portal-subtext leading-relaxed sm:text-[13px]">
            Consolidated monitoring of irrigation projects, field operations and
            digital assets across Galle, Matara and Hambantota.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-portal-line bg-white px-3.5 py-1.5 text-xs font-bold text-portal-subtext shadow-sm dark:bg-portal-surface">
            <CalendarDays className="h-3.5 w-3.5 text-portal-muted" strokeWidth={2} />
            FY 2026/27
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Live · 12 Nov 2026
          </span>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Projects"
          value="47"
          detail="Across 3 districts"
          delta="+4 this quarter"
          icon={<FolderKanban className="h-4 w-4" strokeWidth={1.8} />}
          accent="primary"
        />
        <StatCard
          label="Active Construction"
          value="18"
          detail="7 Galle · 6 Matara · 5 HBT"
          delta="62% of pipeline"
          deltaTone="flat"
          icon={<HardHat className="h-4 w-4" strokeWidth={1.8} />}
          accent="secondary"
        />
        <StatCard
          label="Budget Utilisation"
          value="68.4"
          unit="%"
          detail="LKR 4.82B of 7.05B"
          delta="+3.1% MoM"
          icon={<Landmark className="h-4 w-4" strokeWidth={1.8} />}
          accent="tertiary"
        />
        <StatCard
          label="Digital Assets"
          value="1,284"
          detail="86 added this month"
          delta="98% verified"
          icon={<Database className="h-4 w-4" strokeWidth={1.8} />}
          accent="neutral"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel
          title="Budget Allocation vs Utilisation"
          subtitle="FY 2026/27 · by district"
          className="xl:col-span-2"
        >
          <BudgetChart data={BUDGET_BY_DISTRICT} />
        </Panel>

        <Panel title="Project Status" subtitle="47 registered projects">
          <StatusDonut data={PROJECT_STATUS} />
        </Panel>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-[15px] font-semibold text-portal-ink">
              District Command Hubs
            </h2>
            <p className="mt-0.5 text-[10.5px] text-neutral-500">
              Divisional Engineering Office performance for the current quarter.
            </p>
          </div>
          <span className="hidden font-mono text-[8px] uppercase tracking-[0.1em] text-neutral-400 sm:block">
            Q4 · 2026
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {DISTRICT_HUBS.map((hub) => (
            <article
              key={hub.district}
              className="card-modern overflow-hidden transition-all hover:shadow-lift"
            >
              <header className="flex items-center gap-3 border-b border-portal-line px-5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-950/40 dark:text-primary-300">
                  <Building2 className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading text-sm font-bold text-portal-ink">
                    {hub.district}
                  </h3>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                    {hub.office}
                  </p>
                </div>
                <p className="ml-auto font-heading text-xl font-bold leading-none text-portal-ink">
                  {hub.utilisation}
                  <span className="ml-0.5 text-xs font-semibold text-portal-muted">%</span>
                </p>
              </header>

              <div className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-portal-subtext">
                  <span>Budget utilisation</span>
                  <span className="rounded-full bg-portal-canvas px-2.5 py-0.5 text-[10px] font-bold text-portal-ink">
                    {hub.active} active / {hub.projects}
                  </span>
                </div>
                <ProgressBar
                  value={hub.utilisation}
                  tone={utilisationTone(hub.utilisation)}
                  className="mt-2.5"
                  label={`${hub.district} budget utilisation`}
                />
                <div className="mt-4 flex items-start gap-2.5 border-t border-portal-line pt-3">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                    strokeWidth={2}
                  />
                  <p className="text-xs text-portal-subtext leading-relaxed">{hub.note}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <Panel
          title="Ongoing Projects"
          subtitle="Highest-value works under provincial supervision"
          className="xl:col-span-2"
          bodyClassName="p-0"
          action={
            <Badge tone="primary" dot={false}>
              5 of 47
            </Badge>
          }
        >
          <ul className="divide-y divide-portal-line sm:hidden">
            {ADMIN_PROJECTS.map((project) => (
              <li key={project.code} className="px-3.5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-medium leading-snug text-portal-ink">
                      {project.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.06em] text-neutral-400">
                      {project.code} · {project.value}
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[project.status]}>{project.status}</Badge>
                </div>
                <div className="mt-2 flex items-center gap-2.5">
                  <ProgressBar
                    value={project.progress}
                    tone={
                      project.status === 'Delayed'
                        ? 'danger'
                        : project.status === 'Near completion'
                          ? 'secondary'
                          : 'primary'
                    }
                    className="flex-1"
                    label={`${project.name} progress`}
                  />
                  <span className="font-mono text-[9px] text-neutral-500">{project.progress}%</span>
                </div>
                <p className="mt-1 text-[10px] text-neutral-500">
                  {project.district} · Lead {project.lead}
                </p>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[560px] text-left">
              <thead className="border-b border-portal-line bg-portal-canvas/50">
                <tr>
                  <th className="px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Project</th>
                  <th className="px-4 py-3.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">District</th>
                  <th className="px-4 py-3.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Progress</th>
                  <th className="px-4 py-3.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-portal-line/70">
                {ADMIN_PROJECTS.map((project) => (
                  <tr key={project.code} className="transition-colors hover:bg-portal-canvas/50 dark:hover:bg-white/5">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-950 dark:text-white">{project.name}</p>
                      <p className="mt-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        {project.code} · {project.value} · {project.lead}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-bold text-slate-800 dark:text-slate-200">{project.district}</td>
                    <td className="px-4 py-3.5">
                      <div className="w-36">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                            {project.progress}%
                          </span>
                        </div>
                        <ProgressBar
                          value={project.progress}
                          tone={
                            project.status === 'Delayed'
                              ? 'danger'
                              : project.status === 'Near completion'
                                ? 'secondary'
                                : 'primary'
                          }
                          className="mt-1"
                          label={`${project.name} progress`}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={STATUS_TONE[project.status]}>{project.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Link
            href="/admin/users"
            className={`group block card-modern p-5 transition-all hover:shadow-lift ${
              pendingCount > 0
                ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
                : 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/30'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                  pendingCount > 0
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                }`}
              >
                <UserPlus className="h-5 w-5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-sm font-bold text-portal-ink">
                    Pending approvals
                  </h3>
                  <Badge tone={pendingCount > 0 ? 'warning' : 'success'} dot={false}>
                    {pendingCount}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-portal-subtext">
                  {pendingCount > 0
                    ? `${pendingCount} account ${
                        pendingCount === 1 ? 'request is' : 'requests are'
                      } awaiting Provincial Director review.`
                    : 'No account requests are waiting for review.'}
                </p>
                <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 transition-colors group-hover:text-primary-700">
                  {pendingCount > 0 ? 'Review requests' : 'Open user management'}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                    strokeWidth={2.2}
                  />
                </span>
              </div>
            </div>
          </Link>

          <Panel
            title="Recent Activity"
            subtitle="Portal audit trail"
            bodyClassName="p-0"
            action={
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-neutral-400">
                Last 24h
              </span>
            }
          >
            <ul>
              {ACTIVITY.map((item) => {
                const Icon = ACTIVITY_ICON[item.kind];
                return (
                  <li
                    key={item.title}
                    className="flex gap-3 border-b border-portal-line px-4 py-3 last:border-b-0"
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-sm ${ACTIVITY_TONE[item.kind]}`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-medium leading-snug text-portal-ink">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-neutral-500">
                        {item.meta}
                      </p>
                      <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-400">
                        {item.time}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <section className="border border-primary-200 bg-primary-50/70 shadow-card">
            <div className="flex items-start gap-3 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-700" strokeWidth={1.8} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-[12.5px] font-semibold text-portal-ink">
                    Compliance &amp; Assurance
                  </h3>
                  <Badge tone="primary" dot={false}>
                    Official
                  </Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <div>
                    <dt className="font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-400">
                      Last internal audit
                    </dt>
                    <dd className="mt-0.5 text-[10.5px] font-medium text-portal-ink">
                      04 Nov 2026
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-400">
                      Active sessions
                    </dt>
                    <dd className="mt-0.5 text-[10.5px] font-medium text-portal-ink">
                      6 privileged
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-400">
                      Access reviews
                    </dt>
                    <dd className="mt-0.5 text-[10.5px] font-medium text-portal-ink">2</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[8px] uppercase tracking-[0.08em] text-neutral-400">
                      Data retention
                    </dt>
                    <dd className="mt-0.5 text-[10.5px] font-medium text-portal-ink">
                      7 years
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 border-t border-primary-200/70 pt-2.5 text-[9px] leading-relaxed text-neutral-500">
                  All portal access is logged and reviewed under the Computer
                  Crimes Act No. 24 of 2007.
                </p>
              </div>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
