import type { Role } from '@/lib/auth/roles';
import { isAdminRole } from '@/lib/auth/roles';
import type { SessionUser } from '@/lib/auth/types';

export type ProjectStatus =
  | 'monitoring'
  | 'on_track'
  | 'near_completion'
  | 'delayed'
  | 'on_hold';

export const PROJECT_STATUSES: ProjectStatus[] = [
  'monitoring',
  'on_track',
  'near_completion',
  'delayed',
  'on_hold',
];

export const STATUS_META: Record<ProjectStatus, { label: string; color: string; soft: string }> = {
  on_track: { label: 'On track', color: '#10B981', soft: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' },
  near_completion: { label: 'Near completion', color: '#0EA5E9', soft: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800' },
  monitoring: { label: 'Monitoring', color: '#6366F1', soft: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800' },
  delayed: { label: 'Delayed', color: '#F59E0B', soft: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
  on_hold: { label: 'On hold', color: '#64748B', soft: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/40 dark:text-slate-300 dark:border-slate-700' },
};

export const ACTIVE_STATUSES: ProjectStatus[] = ['on_track', 'near_completion', 'monitoring'];

export type District = {
  id: string;
  slug: string;
  name: string;
  shortCode: string;
  deoName: string | null;
  deoPhone: string | null;
  coverImageUrl: string | null;
  coverImagePath: string | null;
  sortOrder: number;
};

export type Project = {
  id: string;
  code: string;
  name: string;
  districtId: string;
  districtSlug: string;
  districtName: string;
  districtShortCode: string;
  contractor: string | null;
  engineer: string | null;
  projectType: string | null;
  budgetAllocated: number;
  budgetUtilised: number;
  physicalProgress: number;
  financialProgress: number;
  status: ProjectStatus;
  coverPhotoUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  updatedAt: string;
  createdAt: string;
  photoCount: number;
};

export type Photo = {
  id: string;
  projectId: string;
  url: string;
  thumbUrl: string | null;
  caption: string | null;
  takenAt: string | null;
  milestoneId: string | null;
  uploadedByName: string | null;
  isCover: boolean;
  createdAt: string;
};

export type ProgressUpdate = {
  id: string;
  projectId: string;
  physicalOld: number | null;
  physicalNew: number | null;
  financialOld: number | null;
  financialNew: number | null;
  status: ProjectStatus | null;
  remarks: string | null;
  submittedByName: string | null;
  state: 'pending' | 'approved' | 'returned';
  reviewComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type Milestone = {
  id: string;
  projectId: string;
  title: string;
  dueDate: string | null;
  completedAt: string | null;
};

export type ProjectDocument = {
  id: string;
  projectId: string;
  name: string;
  path: string;
  sizeBytes: number | null;
  createdAt: string;
};

export type ActivityEvent = {
  id: string;
  projectId: string | null;
  projectCode: string | null;
  districtId: string | null;
  actorName: string | null;
  kind: string;
  title: string;
  detail: string | null;
  link: string | null;
  createdAt: string;
};

export type YearDistrictStats = {
  slug: string;
  name: string;
  shortCode: string;
  totalProjects: number;
  activeProjects: number;
  allocated: number;
  utilised: number;
  physicalPct: number;
  financialPct: number;
};

export type OverviewSummary = {
  fiscalYear: string;
  generatedAt: string;
  yearStats: {
    year: number;
    fiscalLabel: string;
    byDistrict: YearDistrictStats[];
    totals: {
      totalProjects: number;
      activeProjects: number;
      activePct: number;
      allocated: number;
      utilised: number;
      utilisedPct: number;
    };
  };
  kpis: {
    totalProjects: number;
    newThisQuarter: number;
    activeProjects: number;
    activePctOfPipeline: number;
    activeByDistrict: { slug: string; shortCode: string; count: number }[];
    budgetUtilisedPct: number;
    budgetUtilisedAmount: number;
    budgetAllocatedAmount: number;
    budgetDeltaPct: number | null;
    digitalAssets: number;
    assetsVerifiedPct: number;
    assetsAddedThisMonth: number;
  };
  budgetByDistrict: {
    districtId: string;
    slug: string;
    name: string;
    shortCode: string;
    allocated: number;
    utilised: number;
    projectCount: number;
  }[];
  statusBreakdown: { status: string; label: string; color: string; count: number; pct: number }[];
  districts: (District & {
    projectCount: number;
    activeCount: number;
    budgetUtilisedPct: number;
    progressPct: number;
    alert: { kind: 'reports' | 'milestone' | 'procurement' | 'none'; text: string };
  })[];
  ongoingProjects: Project[];
  ongoingTotal: number;
  pendingApprovals: { accounts: number; progressUpdates: number };
  recentActivity: ActivityEvent[];
};

/** District scope for the current user: null = province-wide. */
export function districtScope(user: SessionUser): string[] | null {
  if (isAdminRole(user.role)) {
    if (user.role === 'provincial_director') return null;
    return user.district ? [user.district] : [];
  }
  return user.district ? [user.district] : [];
}

export function canEditProjects(user: SessionUser): boolean {
  return user.role !== 'technical_officer' || Boolean(user.district);
}

export function normalizeStatus(value: unknown): ProjectStatus {
  return PROJECT_STATUSES.includes(value as ProjectStatus)
    ? (value as ProjectStatus)
    : 'monitoring';
}
