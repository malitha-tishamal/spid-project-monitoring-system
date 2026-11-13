export type BudgetPoint = {
  district: string;
  allocated: number;
  utilised: number;
};

export type StatusSegment = {
  label: string;
  value: number;
  color: string;
};

export type ProjectRow = {
  code: string;
  name: string;
  district: string;
  value: string;
  progress: number;
  lead: string;
  status: 'On track' | 'Monitoring' | 'Near completion' | 'Delayed';
};

export type ActivityItem = {
  time: string;
  title: string;
  meta: string;
  kind: 'asset' | 'inspection' | 'approval' | 'account';
};

export type DistrictHub = {
  district: string;
  office: string;
  projects: number;
  active: number;
  utilisation: number;
  note: string;
};

export type OfficerProject = {
  code: string;
  name: string;
  district: string;
  progress: number;
  milestone: string;
  due: string;
  status: 'On track' | 'Monitoring' | 'Attention';
};

export type ScheduleItem = {
  time: string;
  title: string;
  place: string;
  type: string;
};

export type AssetUpload = {
  name: string;
  project: string;
  type: 'Photo' | 'Drone' | 'Report' | 'Drawing';
  size: string;
  uploaded: string;
  status: 'Verified' | 'Processing';
};

export const BUDGET_BY_DISTRICT: BudgetPoint[] = [
  { district: 'Galle', allocated: 2.4, utilised: 1.72 },
  { district: 'Matara', allocated: 2.1, utilised: 1.41 },
  { district: 'Hambantota', allocated: 1.9, utilised: 1.08 },
];

export const PROJECT_STATUS: StatusSegment[] = [
  { label: 'Near completion', value: 12, color: 'var(--color-primary-600)' },
  { label: 'On track', value: 18, color: 'var(--color-secondary-500)' },
  { label: 'Monitoring', value: 9, color: 'var(--color-tertiary-500)' },
  { label: 'Delayed', value: 5, color: 'var(--color-danger-500)' },
  { label: 'On hold', value: 3, color: 'var(--color-neutral-300)' },
];

export const DISTRICT_HUBS: DistrictHub[] = [
  {
    district: 'Galle',
    office: 'Galle DEO',
    projects: 16,
    active: 7,
    utilisation: 71,
    note: '2 site reports awaiting review',
  },
  {
    district: 'Matara',
    office: 'Matara DEO',
    projects: 17,
    active: 6,
    utilisation: 67,
    note: 'Nilwala barrage milestone due 22 Nov',
  },
  {
    district: 'Hambantota',
    office: 'Hambantota DEO',
    projects: 14,
    active: 5,
    utilisation: 57,
    note: '1 procurement approval pending',
  },
];

export const ADMIN_PROJECTS: ProjectRow[] = [
  {
    code: 'NWP/24-018',
    name: 'Nilwala Barrage Rehabilitation',
    district: 'Matara',
    value: 'LKR 820M',
    progress: 74,
    lead: 'N. Fernando',
    status: 'On track',
  },
  {
    code: 'GAL/23-011',
    name: 'Gin Ganga Flood Control — Phase II',
    district: 'Galle',
    value: 'LKR 1.20B',
    progress: 61,
    lead: 'S. Perera',
    status: 'On track',
  },
  {
    code: 'HBT/25-003',
    name: 'Kirindi Oya Canal Lining',
    district: 'Hambantota',
    value: 'LKR 640M',
    progress: 42,
    lead: 'K. Silva',
    status: 'Monitoring',
  },
  {
    code: 'HBT/22-007',
    name: 'Walawe Irrigation Extension',
    district: 'Hambantota',
    value: 'LKR 980M',
    progress: 88,
    lead: 'A. Bandara',
    status: 'Near completion',
  },
  {
    code: 'MTM/25-006',
    name: 'Akuressa Tank Restoration',
    district: 'Matara',
    value: 'LKR 310M',
    progress: 23,
    lead: 'T. Weerasinghe',
    status: 'Delayed',
  },
];

export const ACTIVITY: ActivityItem[] = [
  {
    time: 'Today · 09:42',
    title: 'Drone survey batch uploaded',
    meta: 'Gin Ganga Flood Control · 14 assets',
    kind: 'asset',
  },
  {
    time: 'Today · 08:15',
    title: 'Site inspection submitted',
    meta: 'Nilwala Barrage · N. Fernando',
    kind: 'inspection',
  },
  {
    time: 'Yesterday · 16:20',
    title: 'Budget revision approved',
    meta: 'Hambantota DEO · LKR 42M reallocation',
    kind: 'approval',
  },
  {
    time: 'Yesterday · 11:05',
    title: 'Officer account provisioned',
    meta: 'Matara DEO · technical_officer role',
    kind: 'account',
  },
];

export const OFFICER_PROJECTS: OfficerProject[] = [
  {
    code: 'NWP/24-018',
    name: 'Nilwala Barrage Rehabilitation',
    district: 'Matara',
    progress: 74,
    milestone: 'Downstream apron concreting',
    due: '22 Nov 2026',
    status: 'On track',
  },
  {
    code: 'MTM/25-006',
    name: 'Akuressa Tank Restoration',
    district: 'Matara',
    progress: 23,
    milestone: 'Bund de-silting and crest survey',
    due: '30 Nov 2026',
    status: 'Attention',
  },
  {
    code: 'GAL/23-011',
    name: 'Gin Ganga Flood Control — Phase II',
    district: 'Galle',
    progress: 61,
    milestone: 'Canal lining — 4.2 km of 7 km',
    due: '12 Dec 2026',
    status: 'On track',
  },
  {
    code: 'HBT/25-003',
    name: 'Kirindi Oya Canal Lining',
    district: 'Hambantota',
    progress: 42,
    milestone: 'Intake gate replacement',
    due: '18 Dec 2026',
    status: 'Monitoring',
  },
  {
    code: 'HBT/22-007',
    name: 'Walawe Irrigation Extension',
    district: 'Hambantota',
    progress: 88,
    milestone: 'Canal outlet structure commissioning',
    due: '05 Dec 2026',
    status: 'On track',
  },
  {
    code: 'GAL/26-004',
    name: 'Moragoda Anicut Rehabilitation',
    district: 'Galle',
    progress: 35,
    milestone: 'Upstream apron survey and design',
    due: '20 Dec 2026',
    status: 'Monitoring',
  },
];

export const OFFICER_SCHEDULE: ScheduleItem[] = [
  {
    time: '08:30',
    title: 'Nilwala site inspection',
    place: 'Downstream apron, Matara',
    type: 'Inspection',
  },
  {
    time: '11:00',
    title: 'Upload drone survey — Akuressa',
    place: 'Matara field office',
    type: 'Assets',
  },
  {
    time: '14:30',
    title: 'Progress review with DEO',
    place: 'Matara DEO conference room',
    type: 'Meeting',
  },
  {
    time: '16:00',
    title: 'Submit weekly field report',
    place: 'SPIPMS portal',
    type: 'Reporting',
  },
];

export const ASSET_UPLOADS: AssetUpload[] = [
  {
    name: 'Downstream apron — progress set 04.jpg',
    project: 'Nilwala Barrage',
    type: 'Photo',
    size: '4.2 MB',
    uploaded: 'Today · 09:42',
    status: 'Verified',
  },
  {
    name: 'Akuressa tank — aerial survey.mp4',
    project: 'Akuressa Tank',
    type: 'Drone',
    size: '182 MB',
    uploaded: 'Today · 08:58',
    status: 'Processing',
  },
  {
    name: 'Canal lining chainage 12+400.pdf',
    project: 'Gin Ganga Phase II',
    type: 'Report',
    size: '1.1 MB',
    uploaded: 'Yesterday · 15:12',
    status: 'Verified',
  },
  {
    name: 'Intake gate as-built drawing.dwg',
    project: 'Kirindi Oya',
    type: 'Drawing',
    size: '8.6 MB',
    uploaded: 'Yesterday · 10:04',
    status: 'Verified',
  },
];
