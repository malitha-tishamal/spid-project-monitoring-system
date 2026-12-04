import fs from 'fs';
import path from 'path';

export type CardPeriod = {
  year: number;
  month: number; // 1-12
  monthLabel: string;
  label: string; // e.g. 'FY 2026 · Nov'
};

export type DistrictCard = {
  id: string; // 'galle' | 'matara' | 'hambantota'
  slug: string;
  deoCode: string;
  title: string;
  leadEngineer: string;
  createdBy: string;
  activeSchemesCount: number;
  activeSchemesText: string;
  totalProjects?: number;
  allocatedAmount?: number;
  utilisedAmount?: number;
  bannerCaption: string;
  coverImageUrl: string;
  capitalAllocation: string;
  physicalFinancial: string;
  physicalPct: number;
  financialPct: number;
  milestoneCompletion: number;
  milestoneText: string;
  alert: {
    text: string;
    type: 'delayed' | 'flagged' | 'on_track';
  };
  keyActiveSchemes: string[];
  buttonText: string;
  buttonTone: 'navy' | 'teal';
  updatedAt: string;
  period?: CardPeriod;
};

export type YearCard = {
  id: string;
  districtSlug: string; // 'galle' | 'matara' | 'hambantota'
  year: number;
  title: string;
  description: string;
  coverImageUrl: string;
  schemesCount: number;
  activeCount: number;
  allocatedBudget: string;
  utilisedBudget: string;
  physicalProgress: number;
  financialProgress: number;
  status: 'active' | 'completed' | 'planning' | 'delayed';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type BOQComponent = {
  id: string;
  itemCode: string;
  name: string;
  description: string;
  weight: number; // e.g. 15.0
  targetProgress: number; // e.g. 100.0
  actualProgress: number; // e.g. 100.0
  weightedActual: number; // (weight * actualProgress) / 100
  statusTag: string; // e.g. 'COMPLETED', 'CURING IN PROGRESS', 'DELAYED - WORKSHOP', 'AHEAD (+5%)', 'MOBILIZED'
  statusTone?: 'success' | 'info' | 'danger' | 'warning' | 'primary';
  notes: string;
};

export type IPCEntry = {
  id: string;
  ipcNumber: string; // e.g. "IPC #01 (Interim)"
  status: 'PAID' | 'UNDER DE REVIEW' | 'PENDING' | 'SUBMITTED';
  certifiedDate: string; // e.g. "08 Feb 2026"
  amount: number; // e.g. 24150000
  paidDate?: string; // e.g. "12 Feb 2026"
  voucherNumber?: string; // e.g. "#GAL-772"
  voucherImageUrl?: string; // Uploaded voucher / bank receipt slip
  verifiedBy?: string; // e.g. "TO J.K. Perera"
  remarks?: string;
};

export type SiteOrderDirective = {
  id: string;
  referenceNo: string; // e.g. "SP/IRR/GAL/BAD/2026/118"
  badge: 'ISSUED TO CONTRACTOR' | 'RECEIVED CONTRACTOR' | 'MANDATORY ACTION' | 'GENERAL INSTRUCTION';
  title: string;
  date: string;
  signatory: string;
  detail?: string;
};

export type ComplianceCheckItem = {
  id: string;
  title: string;
  referenceNo: string;
  status: 'active' | 'pending' | 'expired';
  expiryDate?: string;
  verifiedNotes?: string;
};

export type ProjectInspectionPhoto = {
  id: string;
  title: string;
  url: string;
  capturedDate: string;
  signedBy: string; // e.g. "Eng. TO J.K. Perera"
  chainage?: string;
};

export type HydrologyLog = {
  stationName: string;
  isLive: boolean;
  riverLevelMeters: number;
  safeMarginMeters: number;
  rainStoppageDays: number;
  totalPrecipitationMm: number;
  eotClaimStatus: string;
  eotNote: string;
  clauseReference: string;
};

export type HubProject = {
  id: string;
  code: string;
  name: string;
  districtSlug: string;
  districtName: string;
  year: number;
  contractor: string;
  engineer: string;
  projectType: string;
  budgetAllocated: number;
  budgetUtilised: number;
  physicalProgress: number;
  financialProgress: number;
  status: 'on_track' | 'monitoring' | 'near_completion' | 'delayed' | 'on_hold' | 'completed';
  startDate: string;
  endDate: string;
  coverPhotoUrl?: string;
  keyMilestone?: string;
  remarks?: string;
  lastUpdatedBy?: string;
  updatedAt: string;
  createdAt: string;

  // Rich engineering dossier fields (as depicted in official SPID drawings)
  sinhalaTitle?: string;
  tamilTitle?: string;
  subDivision?: string;
  riverBasin?: string;
  waterCriticality?: 'HIGH WATER CRITICALITY' | 'MODERATE CRITICALITY' | 'NORMAL SEASONAL';
  contractorRegNo?: string;
  assignedTO?: string;
  scheduleWindow?: string;
  targetPhysicalProgress?: number;
  targetProgress?: number;
  scheduleRevision?: string;
  totalContractDays?: number;
  daysElapsed?: number;
  advanceLimitPercent?: number;
  advancePaidAmount?: number;
  advanceRecoveredPercent?: number;
  retentionPercent?: number;
  retentionHeldAmount?: number;
  boqComponents?: BOQComponent[];
  ipcs?: IPCEntry[];
  siteOrders?: SiteOrderDirective[];
  complianceChecklist?: ComplianceCheckItem[];
  inspectionPhotos?: ProjectInspectionPhoto[];
  hydrology?: HydrologyLog;
};

export type HubProgressLog = {
  id: string;
  projectId: string;
  physicalProgress: number;
  financialProgress: number;
  status: string;
  remarks: string;
  submittedBy: string;
  submittedByName: string;
  role: string;
  createdAt: string;
};

type StoreData = {
  districtCards: DistrictCard[];
  yearCards: YearCard[];
  projects: HubProject[];
  progressLogs: HubProgressLog[];
};

const DATA_FILE = path.join(process.cwd(), 'data', 'district-hub-data.json');

const INITIAL_DISTRICT_CARDS: DistrictCard[] = [
  {
    id: 'galle',
    slug: 'galle',
    deoCode: 'DEO-GALLE-01',
    title: 'Galle District Office',
    leadEngineer: 'Eng. M.D. Senaratne (DE)',
    createdBy: 'PD',
    activeSchemesCount: 48,
    activeSchemesText: '48 Schemes Active',
    bannerCaption: 'Gin Ganga Basin & Coastal Drainage Division',
    coverImageUrl: '/districts/galle-thumb.webp',
    capitalAllocation: 'Rs. 620.5M',
    physicalFinancial: '64.2% / 58.0%',
    physicalPct: 64.2,
    financialPct: 58.0,
    milestoneCompletion: 64.2,
    milestoneText: '64.2% Actual',
    alert: {
      text: '2 Schemes Delayed (Import Gates & Desilting)',
      type: 'delayed',
    },
    keyActiveSchemes: [
      'Baddegama Anicut Rehabilitation (Rs. 142M)',
      'Gin Ganga Flood Protection Bund Scheme II',
    ],
    buttonText: 'Enter Galle Project Register',
    buttonTone: 'navy',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'matara',
    slug: 'matara',
    deoCode: 'DEO-MTR-02',
    title: 'Matara District Office',
    leadEngineer: 'Eng. S.K. Wanigasooriya (DE)',
    createdBy: 'PD',
    activeSchemesCount: 52,
    activeSchemesText: '52 Schemes Active',
    bannerCaption: 'Nilwala Ganga Lower Basin & Salt Exclusion...',
    coverImageUrl: '/districts/matara-thumb.webp',
    capitalAllocation: 'Rs. 715.0M',
    physicalFinancial: '71.5% / 69.2%',
    physicalPct: 71.5,
    financialPct: 69.2,
    milestoneCompletion: 71.5,
    milestoneText: '71.5% Actual (On Target)',
    alert: {
      text: '1 Scheme Flagged | 1 Pending IPC Review',
      type: 'flagged',
    },
    keyActiveSchemes: [
      'Nilwala Ganga Left Bank Scheme (Rs. 280M)',
      'Akuressa Salt Water Exclusion Barrage Works',
    ],
    buttonText: 'Enter Matara Project Register',
    buttonTone: 'teal',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'hambantota',
    slug: 'hambantota',
    deoCode: 'DEO-HBT-03',
    title: 'Hambantota District Office',
    leadEngineer: 'Eng. C.A. Samaradiwakara (DE)',
    createdBy: 'PD',
    activeSchemesCount: 42,
    activeSchemesText: '42 Schemes Active',
    bannerCaption: 'Walawe & Kirindi Oya Agricultural Comman...',
    coverImageUrl: '/districts/hambantota-thumb.webp',
    capitalAllocation: 'Rs. 504.5M',
    physicalFinancial: '52.8% / 46.5%',
    physicalPct: 52.8,
    financialPct: 46.5,
    milestoneCompletion: 52.8,
    milestoneText: '52.8% Actual (Target 68%)',
    alert: {
      text: '3 Schemes Delayed (Weather & Material Stoppage)',
      type: 'delayed',
    },
    keyActiveSchemes: [
      'Kirindi Oya Feeder Canal De-silting (Rs. 89M)',
      'Walawe Downstream Spillway Rehabilitation',
    ],
    buttonText: 'Enter Hambantota Project Register',
    buttonTone: 'navy',
    updatedAt: new Date().toISOString(),
  },
];

const INITIAL_YEAR_CARDS: YearCard[] = [
  // Galle years
  {
    id: 'yr-galle-2024',
    districtSlug: 'galle',
    year: 2024,
    title: '2024 Annual Development Programme',
    description: 'Capital Works, Drainage Infrastructure & Irrigation Rehabilitation Programme - 2024',
    coverImageUrl: '/districts/galle-thumb.webp',
    schemesCount: 18,
    activeCount: 18,
    allocatedBudget: 'Rs. 185.5M',
    utilisedBudget: 'Rs. 172.0M',
    physicalProgress: 92.5,
    financialProgress: 92.7,
    status: 'completed',
    createdBy: 'PD',
    createdAt: '2024-01-10T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'yr-galle-2025',
    districtSlug: 'galle',
    year: 2025,
    title: '2025 Annual Development Programme',
    description: 'Gin Ganga Flood Protection Bund Scheme & Coastal Drainage Division Works - 2025',
    coverImageUrl: '/districts/galle-thumb.webp',
    schemesCount: 20,
    activeCount: 16,
    allocatedBudget: 'Rs. 245.0M',
    utilisedBudget: 'Rs. 157.3M',
    physicalProgress: 64.2,
    financialProgress: 58.0,
    status: 'active',
    createdBy: 'PD',
    createdAt: '2025-01-15T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'yr-galle-2026',
    districtSlug: 'galle',
    year: 2026,
    title: '2026 Annual Development Programme',
    description: 'Priority Irrigation Schemes, Anicut Upgrades & Salinity Barrier Rehabilitation - 2026',
    coverImageUrl: '/districts/galle-thumb.webp',
    schemesCount: 10,
    activeCount: 10,
    allocatedBudget: 'Rs. 190.0M',
    utilisedBudget: 'Rs. 42.1M',
    physicalProgress: 24.5,
    financialProgress: 22.1,
    status: 'active',
    createdBy: 'PD',
    createdAt: '2026-01-05T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },

  // Matara years
  {
    id: 'yr-matara-2024',
    districtSlug: 'matara',
    year: 2024,
    title: '2024 Annual Development Programme',
    description: 'Nilwala Ganga Basin Flood Mitigation & Salt Water Exclusion Barrage Works - 2024',
    coverImageUrl: '/districts/matara-thumb.webp',
    schemesCount: 16,
    activeCount: 16,
    allocatedBudget: 'Rs. 210.0M',
    utilisedBudget: 'Rs. 201.2M',
    physicalProgress: 95.8,
    financialProgress: 95.8,
    status: 'completed',
    createdBy: 'PD',
    createdAt: '2024-01-10T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'yr-matara-2025',
    districtSlug: 'matara',
    year: 2025,
    title: '2025 Annual Development Programme',
    description: 'Nilwala Ganga Left Bank Scheme & Akuressa Salt Water Exclusion Works - 2025',
    coverImageUrl: '/districts/matara-thumb.webp',
    schemesCount: 22,
    activeCount: 18,
    allocatedBudget: 'Rs. 315.0M',
    utilisedBudget: 'Rs. 218.0M',
    physicalProgress: 71.5,
    financialProgress: 69.2,
    status: 'active',
    createdBy: 'PD',
    createdAt: '2025-01-15T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'yr-matara-2026',
    districtSlug: 'matara',
    year: 2026,
    title: '2026 Annual Development Programme',
    description: 'Secondary Canal Network Modernisation & Automated Sluice Infrastructure - 2026',
    coverImageUrl: '/districts/matara-thumb.webp',
    schemesCount: 14,
    activeCount: 14,
    allocatedBudget: 'Rs. 190.0M',
    utilisedBudget: 'Rs. 35.5M',
    physicalProgress: 18.2,
    financialProgress: 18.6,
    status: 'active',
    createdBy: 'PD',
    createdAt: '2026-01-05T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },

  // Hambantota years
  {
    id: 'yr-hbt-2024',
    districtSlug: 'hambantota',
    year: 2024,
    title: '2024 Annual Development Programme',
    description: 'Walawe & Kirindi Oya Agricultural Command Area Rehabilitation - 2024',
    coverImageUrl: '/districts/hambantota-thumb.webp',
    schemesCount: 15,
    activeCount: 15,
    allocatedBudget: 'Rs. 165.0M',
    utilisedBudget: 'Rs. 148.5M',
    physicalProgress: 90.0,
    financialProgress: 90.0,
    status: 'completed',
    createdBy: 'PD',
    createdAt: '2024-01-10T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'yr-hbt-2025',
    districtSlug: 'hambantota',
    year: 2025,
    title: '2025 Annual Development Programme',
    description: 'Kirindi Oya Feeder Canal De-silting & Downstream Spillway Works - 2025',
    coverImageUrl: '/districts/hambantota-thumb.webp',
    schemesCount: 18,
    activeCount: 14,
    allocatedBudget: 'Rs. 210.0M',
    utilisedBudget: 'Rs. 97.6M',
    physicalProgress: 52.8,
    financialProgress: 46.5,
    status: 'delayed',
    createdBy: 'PD',
    createdAt: '2025-01-15T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'yr-hbt-2026',
    districtSlug: 'hambantota',
    year: 2026,
    title: '2026 Annual Development Programme',
    description: 'Drought Resilience, Tank Cascade Renovation & Lift Irrigation Expansion - 2026',
    coverImageUrl: '/districts/hambantota-thumb.webp',
    schemesCount: 9,
    activeCount: 9,
    allocatedBudget: 'Rs. 129.5M',
    utilisedBudget: 'Rs. 22.1M',
    physicalProgress: 17.5,
    financialProgress: 17.0,
    status: 'active',
    createdBy: 'PD',
    createdAt: '2026-01-05T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
];

const INITIAL_PROJECTS: HubProject[] = [
  // Galle 2025
  {
    id: 'prj-gal-25-001',
    code: 'GAL/25-001',
    name: 'Baddegama Anicut Rehabilitation & Sluice Modernisation',
    districtSlug: 'galle',
    districtName: 'Galle',
    year: 2025,
    contractor: 'Ceylon Infra Works Ltd',
    engineer: 'Eng. M.D. Senaratne (DE)',
    projectType: 'Flood Control',
    budgetAllocated: 142000000,
    budgetUtilised: 91164000,
    physicalProgress: 64.2,
    financialProgress: 64.2,
    status: 'on_track',
    startDate: '2025-02-01',
    endDate: '2025-11-30',
    coverPhotoUrl: '/districts/galle-thumb.webp',
    keyMilestone: 'Crest gate mechanical overhaul and downstream apron repair',
    remarks: 'Concrete lining for left canal bank completed up to Ch. 2+450',
    updatedAt: new Date().toISOString(),
    createdAt: '2025-01-20T00:00:00.000Z',
  },
  {
    id: 'prj-gal-25-002',
    code: 'GAL/25-002',
    name: 'Gin Ganga Flood Protection Bund Scheme II',
    districtSlug: 'galle',
    districtName: 'Galle',
    year: 2025,
    contractor: 'Southern Civil Engineers',
    engineer: 'Eng. K. Silva (TO)',
    projectType: 'Drainage',
    budgetAllocated: 103000000,
    budgetUtilised: 66126000,
    physicalProgress: 64.2,
    financialProgress: 64.2,
    status: 'monitoring',
    startDate: '2025-03-01',
    endDate: '2025-12-15',
    coverPhotoUrl: '/districts/galle-thumb.webp',
    keyMilestone: 'Earthen dyke compaction and revetment pitching',
    remarks: 'Riprap stone armoring completed on riverside slope',
    updatedAt: new Date().toISOString(),
    createdAt: '2025-01-22T00:00:00.000Z',
  },
  // Galle 2024
  {
    id: 'prj-gal-24-001',
    code: 'GAL/24-001',
    name: 'Nagoda Canal Lining & Desilting Project',
    districtSlug: 'galle',
    districtName: 'Galle',
    year: 2024,
    contractor: 'Solaris Construction',
    engineer: 'Eng. K. Silva (TO)',
    projectType: 'Canal',
    budgetAllocated: 95000000,
    budgetUtilised: 92150000,
    physicalProgress: 97.0,
    financialProgress: 97.0,
    status: 'near_completion',
    startDate: '2024-01-15',
    endDate: '2024-10-30',
    coverPhotoUrl: '/districts/galle-thumb.webp',
    keyMilestone: 'Final commissioning and canal filling trial',
    remarks: 'Completed smoothly with handed over test certificate',
    updatedAt: new Date().toISOString(),
    createdAt: '2024-01-10T00:00:00.000Z',
  },
  // Galle 2026
  {
    id: 'prj-gal-26-001',
    code: 'GAL/26-001',
    name: 'Madu Ganga Estuary Salt Barrier Upgrade',
    districtSlug: 'galle',
    districtName: 'Galle',
    year: 2026,
    contractor: 'Ruhunu Builders',
    engineer: 'Eng. M.D. Senaratne (DE)',
    projectType: 'Irrigation',
    budgetAllocated: 110000000,
    budgetUtilised: 26400000,
    physicalProgress: 24.0,
    financialProgress: 24.0,
    status: 'on_track',
    startDate: '2026-01-10',
    endDate: '2026-12-31',
    coverPhotoUrl: '/districts/galle-thumb.webp',
    keyMilestone: 'Sheet pile driving and cofferdam dewatering',
    remarks: 'Site mobilization completed, materials delivered',
    updatedAt: new Date().toISOString(),
    createdAt: '2026-01-05T00:00:00.000Z',
  },

  // Matara 2025
  {
    id: 'prj-mat-25-001',
    code: 'MAT/25-001',
    name: 'Nilwala Ganga Left Bank Scheme (Package A)',
    districtSlug: 'matara',
    districtName: 'Matara',
    year: 2025,
    contractor: 'Ruhunu Builders Pvt Ltd',
    engineer: 'Eng. S.K. Wanigasooriya (DE)',
    projectType: 'Irrigation',
    budgetAllocated: 280000000,
    budgetUtilised: 200200000,
    physicalProgress: 71.5,
    financialProgress: 71.5,
    status: 'on_track',
    startDate: '2025-01-20',
    endDate: '2025-10-31',
    coverPhotoUrl: '/districts/matara-thumb.webp',
    keyMilestone: 'Main pump station dry testing and canal feeder lining',
    remarks: 'Pumping main pressure test successful at 6.5 bar',
    updatedAt: new Date().toISOString(),
    createdAt: '2025-01-15T00:00:00.000Z',
  },
  {
    id: 'prj-mat-25-002',
    code: 'MAT/25-002',
    name: 'Akuressa Salt Water Exclusion Barrage Works',
    districtSlug: 'matara',
    districtName: 'Matara',
    year: 2025,
    contractor: 'AquaTech Engineers',
    engineer: 'Eng. N. Fernando (TO)',
    projectType: 'Flood Control',
    budgetAllocated: 35000000,
    budgetUtilised: 17800000,
    physicalProgress: 71.5,
    financialProgress: 50.8,
    status: 'monitoring',
    startDate: '2025-02-15',
    endDate: '2025-11-15',
    coverPhotoUrl: '/districts/matara-thumb.webp',
    keyMilestone: 'Tidal flap gate calibration and electronic actuator setup',
    remarks: 'Awaiting IPC review for interim claim 03',
    updatedAt: new Date().toISOString(),
    createdAt: '2025-01-18T00:00:00.000Z',
  },
  // Matara 2024
  {
    id: 'prj-mat-24-001',
    code: 'MAT/24-001',
    name: 'Lower Nilwala Pumping House Overhaul',
    districtSlug: 'matara',
    districtName: 'Matara',
    year: 2024,
    contractor: 'Ceylon Infra Works Ltd',
    engineer: 'Eng. N. Fernando (TO)',
    projectType: 'Drainage',
    budgetAllocated: 110000000,
    budgetUtilised: 108900000,
    physicalProgress: 99.0,
    financialProgress: 99.0,
    status: 'near_completion',
    startDate: '2024-02-01',
    endDate: '2024-11-20',
    coverPhotoUrl: '/districts/matara-thumb.webp',
    keyMilestone: 'Handover inspection and warranty period certification',
    remarks: 'Operation handover completed to DEO Matara',
    updatedAt: new Date().toISOString(),
    createdAt: '2024-01-10T00:00:00.000Z',
  },

  // Hambantota 2025
  {
    id: 'prj-hbt-25-001',
    code: 'HBT/25-001',
    name: 'Kirindi Oya Feeder Canal De-silting & Retaining Walls',
    districtSlug: 'hambantota',
    districtName: 'Hambantota',
    year: 2025,
    contractor: 'Southern Civil Engineers',
    engineer: 'Eng. C.A. Samaradiwakara (DE)',
    projectType: 'Canal',
    budgetAllocated: 89000000,
    budgetUtilised: 46992000,
    physicalProgress: 52.8,
    financialProgress: 52.8,
    status: 'delayed',
    startDate: '2025-02-01',
    endDate: '2025-12-31',
    coverPhotoUrl: '/districts/hambantota-thumb.webp',
    keyMilestone: 'Canal bed de-silting and stone masonry retaining wall',
    remarks: 'Work delayed due to unseasonal rainfall and gravel supply shortage',
    updatedAt: new Date().toISOString(),
    createdAt: '2025-01-20T00:00:00.000Z',
  },
  {
    id: 'prj-hbt-25-002',
    code: 'HBT/25-002',
    name: 'Walawe Downstream Spillway Rehabilitation',
    districtSlug: 'hambantota',
    districtName: 'Hambantota',
    year: 2025,
    contractor: 'Solaris Construction',
    engineer: 'Eng. C.A. Samaradiwakara (DE)',
    projectType: 'Irrigation',
    budgetAllocated: 121000000,
    budgetUtilised: 50608000,
    physicalProgress: 52.8,
    financialProgress: 41.8,
    status: 'delayed',
    startDate: '2025-03-01',
    endDate: '2025-11-30',
    coverPhotoUrl: '/districts/hambantota-thumb.webp',
    keyMilestone: 'Chute concrete resurfacing and energy dissipator repair',
    remarks: 'Imported epoxy mortar delayed at Colombo port customs clearance',
    updatedAt: new Date().toISOString(),
    createdAt: '2025-01-25T00:00:00.000Z',
  },
  // Hambantota 2024
  {
    id: 'prj-hbt-24-001',
    code: 'HBT/24-001',
    name: 'Ridiyagama Tank Spill & Sluice Strengthening',
    districtSlug: 'hambantota',
    districtName: 'Hambantota',
    year: 2024,
    contractor: 'Ruhunu Builders Pvt Ltd',
    engineer: 'Eng. C.A. Samaradiwakara (DE)',
    projectType: 'Irrigation',
    budgetAllocated: 95000000,
    budgetUtilised: 87400000,
    physicalProgress: 92.0,
    financialProgress: 92.0,
    status: 'completed',
    startDate: '2024-01-15',
    endDate: '2024-09-30',
    coverPhotoUrl: '/districts/hambantota-thumb.webp',
    keyMilestone: 'Spillway crest protection and riprap apron completed',
    remarks: 'Certified by Irrigation Department Engineering panel',
    updatedAt: new Date().toISOString(),
    createdAt: '2024-01-10T00:00:00.000Z',
  },
];

function readStore(): StoreData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(content) as Partial<StoreData>;
      return {
        districtCards: parsed.districtCards && parsed.districtCards.length > 0 ? parsed.districtCards : INITIAL_DISTRICT_CARDS,
        yearCards: parsed.yearCards && parsed.yearCards.length > 0 ? parsed.yearCards : INITIAL_YEAR_CARDS,
        projects: parsed.projects && parsed.projects.length > 0 ? parsed.projects : INITIAL_PROJECTS,
        progressLogs: parsed.progressLogs ?? [],
      };
    }
  } catch (err) {
    console.error('Failed to read district hub store:', err);
  }

  // Initialize and write defaults
  const initialData: StoreData = {
    districtCards: INITIAL_DISTRICT_CARDS,
    yearCards: INITIAL_YEAR_CARDS,
    projects: INITIAL_PROJECTS,
    progressLogs: [],
  };
  writeStore(initialData);
  return initialData;
}

function writeStore(data: StoreData): void {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write district hub store:', err);
  }
}

// ---------------- District Cards operations ----------------

const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function currentCardPeriod(now: Date): CardPeriod {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthLabel = MONTH_LABELS[month - 1];
  return { year, month, monthLabel, label: `FY ${year} · ${monthLabel.slice(0, 3)}` };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Latest progress report for a project that was filed on or before the period cut-off. */
function progressAt(
  project: HubProject,
  logs: HubProgressLog[],
  cutoff: Date,
): { physical: number; financial: number } {
  let latest: HubProgressLog | undefined;
  for (const log of logs) {
    if (log.projectId !== project.id) continue;
    const at = new Date(log.createdAt).getTime();
    if (at > cutoff.getTime()) continue;
    if (!latest || at > new Date(latest.createdAt).getTime()) latest = log;
  }
  return latest
    ? { physical: latest.physicalProgress, financial: latest.financialProgress }
    : { physical: project.physicalProgress, financial: project.financialProgress };
}

export function getDistrictCards(now: Date = new Date()): DistrictCard[] {
  const store = readStore();
  const period = currentCardPeriod(now);
  const monthEnd = new Date(period.year, period.month, 0, 23, 59, 59, 999);

  return store.districtCards.map((card) => {
    // Only schemes registered for the current programme year that had started by
    // the end of the reporting month feed the card metrics.
    const yearProjects = store.projects.filter(
      (p) =>
        p.districtSlug.toLowerCase() === card.slug.toLowerCase() &&
        p.year === period.year &&
        new Date(p.startDate).getTime() <= monthEnd.getTime(),
    );

    const activeProjects = yearProjects.filter((p) => p.status !== 'completed');
    const totalAlloc = yearProjects.reduce((sum, p) => sum + (Number(p.budgetAllocated) || 0), 0);

    const progress = yearProjects.map((p) => ({
      project: p,
      ...progressAt(p, store.progressLogs, monthEnd),
    }));
    const totalUtil = progress.reduce(
      (sum, { project, financial }) =>
        sum + (Number(project.budgetAllocated) || 0) * (financial / 100),
      0,
    );

    // Budget-weighted so large schemes carry their real share of the programme.
    const physicalPct =
      totalAlloc > 0
        ? round1(
            progress.reduce(
              (sum, { project, physical }) =>
                sum + (Number(project.budgetAllocated) || 0) * physical,
              0,
            ) / totalAlloc,
          )
        : 0;
    const financialPct = totalAlloc > 0 ? round1((totalUtil / totalAlloc) * 100) : 0;

    const delayedSchemes = activeProjects.filter((p) => p.status === 'delayed');
    const keyActiveSchemes = [...activeProjects]
      .sort((a, b) => b.budgetAllocated - a.budgetAllocated)
      .slice(0, 2)
      .map((p) => `${p.name} (Rs. ${(p.budgetAllocated / 1e6).toFixed(0)}M)`);

    let alert: DistrictCard['alert'];
    if (activeProjects.length === 0) {
      alert = { text: `No schemes registered for FY ${period.year}`, type: 'flagged' };
    } else if (delayedSchemes.length > 0) {
      const summaryNames = delayedSchemes
        .map((d) => d.name.split(' ')[0])
        .slice(0, 2)
        .join(' & ');
      alert = {
        text: `${delayedSchemes.length} Schemes Delayed (${summaryNames})`,
        type: 'delayed',
      };
    } else if (activeProjects.some((p) => p.status === 'monitoring')) {
      alert = { text: '1 Scheme Flagged | Pending Progress Review', type: 'flagged' };
    } else {
      alert = { text: `${activeProjects.length} Schemes Active · On Track`, type: 'on_track' };
    }

    const milestoneText = `${physicalPct}% Actual${physicalPct >= 70 ? ' (On Target)' : ''}`;

    return {
      ...card,
      activeSchemesCount: activeProjects.length,
      activeSchemesText: `${activeProjects.length} Schemes Active`,
      totalProjects: yearProjects.length,
      allocatedAmount: Math.round(totalAlloc),
      utilisedAmount: Math.round(totalUtil),
      capitalAllocation: `Rs. ${(totalAlloc / 1e6).toFixed(1)}M`,
      physicalFinancial: `${physicalPct}% / ${financialPct}%`,
      physicalPct,
      financialPct,
      milestoneCompletion: physicalPct,
      milestoneText,
      keyActiveSchemes,
      alert,
      period,
    };
  });
}

export function getDistrictCardById(id: string): DistrictCard | null {
  const cards = getDistrictCards();
  return cards.find((c) => c.id === id || c.slug === id) ?? null;
}

export function updateDistrictCard(id: string, updates: Partial<DistrictCard>): DistrictCard | null {
  const store = readStore();
  const index = store.districtCards.findIndex((c) => c.id === id || c.slug === id);
  if (index === -1) return null;

  const existing = store.districtCards[index];
  const updated: DistrictCard = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  store.districtCards[index] = updated;
  writeStore(store);
  return updated;
}

// ---------------- Year Cards operations ----------------
export function getYearCards(districtSlug?: string): YearCard[] {
  const store = readStore();
  let list = store.yearCards;
  if (districtSlug) {
    list = list.filter((y) => y.districtSlug.toLowerCase() === districtSlug.toLowerCase());
  }
  return list.sort((a, b) => b.year - a.year);
}

export function getYearCardById(id: string): YearCard | null {
  const store = readStore();
  return store.yearCards.find((y) => y.id === id) ?? null;
}

export function addYearCard(input: {
  districtSlug: string;
  year: number;
  title?: string;
  description?: string;
  coverImageUrl?: string;
  allocatedBudget?: string;
  schemesCount?: number;
  createdBy?: string;
}): YearCard {
  const store = readStore();
  const year = input.year;
  const districtSlug = input.districtSlug.toLowerCase();

  // District name capitalized
  const districtName = districtSlug.charAt(0).toUpperCase() + districtSlug.slice(1);

  // Auto-generate default title and text if not provided
  const title = input.title?.trim() || `${year} Annual Development Programme`;
  const description =
    input.description?.trim() ||
    `Capital Works, Drainage Infrastructure & Irrigation Rehabilitation Programme - ${year} (${districtName} District)`;

  const defaultThumb =
    districtSlug === 'galle'
      ? '/districts/galle-thumb.webp'
      : districtSlug === 'matara'
      ? '/districts/matara-thumb.webp'
      : '/districts/hambantota-thumb.webp';

  const newCard: YearCard = {
    id: `yr-${districtSlug}-${year}-${Date.now().toString(36)}`,
    districtSlug,
    year,
    title,
    description,
    coverImageUrl: input.coverImageUrl?.trim() || defaultThumb,
    schemesCount: input.schemesCount ?? 12,
    activeCount: input.schemesCount ?? 12,
    allocatedBudget: input.allocatedBudget?.trim() || `Rs. ${Math.floor(150 + Math.random() * 100)}.0M`,
    utilisedBudget: 'Rs. 0.0M',
    physicalProgress: 0,
    financialProgress: 0,
    status: year >= new Date().getFullYear() ? 'active' : 'completed',
    createdBy: input.createdBy || 'PD',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.yearCards.push(newCard);
  writeStore(store);
  return newCard;
}

export function updateYearCard(id: string, updates: Partial<YearCard>): YearCard | null {
  const store = readStore();
  const index = store.yearCards.findIndex((y) => y.id === id);
  if (index === -1) return null;

  const existing = store.yearCards[index];
  const updated: YearCard = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  store.yearCards[index] = updated;
  writeStore(store);
  return updated;
}

export function deleteYearCard(id: string): boolean {
  const store = readStore();
  const initialLength = store.yearCards.length;
  store.yearCards = store.yearCards.filter((y) => y.id !== id);
  if (store.yearCards.length !== initialLength) {
    writeStore(store);
    return true;
  }
  return false;
}

// ---------------- Project operations ----------------
export function ensureProjectDossier(p: HubProject): HubProject {
  const isBaddegama =
    p.code.includes('GAL/25-001') ||
    p.code.includes('2026-001') ||
    p.name.toLowerCase().includes('baddegama');

  const defaultBOQ: BOQComponent[] = isBaddegama
    ? [
        {
          id: 'boq-1',
          itemCode: 'BOQ Items 1.01 - 1.14',
          name: '1.0 Earthwork & Deep Cut Foundation Excavation',
          description: 'Excavation in hard rock and weathered granite for weir foundation key trench',
          weight: 15.0,
          targetProgress: 100.0,
          actualProgress: 100.0,
          weightedActual: 15.0,
          statusTag: 'COMPLETED',
          statusTone: 'success',
          notes: 'NBRO geo-stability signed & certified',
        },
        {
          id: 'boq-2',
          itemCode: 'BOQ Items 2.01 - 2.22 (Grade 35 Ready-Mix)',
          name: '2.0 Reinforced Concrete Anicut Weir Crest & Abutments',
          description: 'C35 mass concrete pour, dowel anchors, waterstops, and training walls',
          weight: 35.0,
          targetProgress: 75.0,
          actualProgress: 72.0,
          weightedActual: 25.2,
          statusTag: 'CURING IN PROGRESS',
          statusTone: 'info',
          notes: '28-day cube strength: 32.5 N/mm² (Valid)',
        },
        {
          id: 'boq-3',
          itemCode: 'BOQ Items 3.01 - 3.19 (Electro-mechanical)',
          name: '3.0 Hydraulic Radial Sluice Gates (3 Nos) & Hoist Gantry',
          description: 'Fabrication of radial structural skin plates, rubber seals, winch machinery',
          weight: 25.0,
          targetProgress: 55.0,
          actualProgress: 45.0,
          weightedActual: 11.25,
          statusTag: 'DELAYED - WORKSHOP',
          statusTone: 'danger',
          notes: 'Fabrication done; haulage clearance pending',
        },
        {
          id: 'boq-4',
          itemCode: 'BOQ Items 4.01 - 4.12 (Geotextile + 75mm C20)',
          name: '4.0 Left Bank 3.2km Trapezoidal Concrete Canal Lining',
          description: 'Non-woven needle punched geotextile underlay, 75mm plain concrete slope slab',
          weight: 20.0,
          targetProgress: 50.0,
          actualProgress: 55.0,
          weightedActual: 11.0,
          statusTag: 'AHEAD (+5%)',
          statusTone: 'success',
          notes: '1.76 km fully paved & expansion joints sealed',
        },
        {
          id: 'boq-5',
          itemCode: 'BOQ Items 5.01 - 5.08',
          name: '5.0 Ancillary Scour Sluice & Downstream Rip-rap Protection',
          description: 'Heavy boulder riprap apron pitching 450mm nominal rock diameter',
          weight: 5.0,
          targetProgress: 40.0,
          actualProgress: 30.0,
          weightedActual: 1.5,
          statusTag: 'MOBILIZED',
          statusTone: 'warning',
          notes: 'Rip-rap rock boulders delivered to staging yard',
        },
      ]
    : [
        {
          id: `boq-${p.id}-1`,
          itemCode: 'BOQ Items 1.01 - 1.10',
          name: '1.0 Site Demarcation & Foundation Preparation',
          description: 'Surveying, clearing, dewatering, and sub-base compaction',
          weight: 20.0,
          targetProgress: 100.0,
          actualProgress: Math.min(100, Math.round(p.physicalProgress * 1.4)),
          weightedActual: Math.round(((20.0 * Math.min(100, Math.round(p.physicalProgress * 1.4))) / 100) * 10) / 10,
          statusTag: p.physicalProgress >= 50 ? 'COMPLETED' : 'IN PROGRESS',
          statusTone: 'success',
          notes: 'Site clearance and foundation inspection passed',
        },
        {
          id: `boq-${p.id}-2`,
          itemCode: 'BOQ Items 2.01 - 2.30',
          name: '2.0 Main Civil Structure & Canal / Bund Lining',
          description: 'Reinforced concrete structures, earth embankments, and masonry works',
          weight: 50.0,
          targetProgress: Math.min(100, Math.round(p.physicalProgress + 4)),
          actualProgress: Math.round(p.physicalProgress),
          weightedActual: Math.round(((50.0 * Math.round(p.physicalProgress)) / 100) * 10) / 10,
          statusTag: p.status === 'delayed' ? 'DELAYED' : 'ON TRACK',
          statusTone: p.status === 'delayed' ? 'danger' : 'info',
          notes: 'Structural works proceeding per approved drawings',
        },
        {
          id: `boq-${p.id}-3`,
          itemCode: 'BOQ Items 3.01 - 3.15',
          name: '3.0 Sluice Gate Mechanics & Downstream Apron',
          description: 'Gate valves, spillway aprons, energy dissipators, telemetry',
          weight: 30.0,
          targetProgress: Math.min(100, Math.round(p.physicalProgress)),
          actualProgress: Math.max(0, Math.round(p.physicalProgress - 12)),
          weightedActual: Math.round(((30.0 * Math.max(0, Math.round(p.physicalProgress - 12))) / 100) * 10) / 10,
          statusTag: 'MOBILIZED',
          statusTone: 'warning',
          notes: 'Materials on site awaiting structural placement',
        },
      ];

  const contractSum = p.budgetAllocated;
  const defaultIPCs: IPCEntry[] = isBaddegama
    ? [
        {
          id: 'ipc-1',
          ipcNumber: 'IPC #01 (Interim)',
          status: 'PAID',
          certifiedDate: '08 Feb 2026',
          amount: 24150000,
          paidDate: '12 Feb 2026',
          voucherNumber: '#GAL-772',
          verifiedBy: 'Eng. TO J.K. Perera',
          remarks: 'Earthwork excavation and foundation base pour measurement certified',
        },
        {
          id: 'ipc-2',
          ipcNumber: 'IPC #02 (Interim)',
          status: 'PAID',
          certifiedDate: '26 Feb 2026',
          amount: 30000000,
          paidDate: '02 Mar 2026',
          voucherNumber: '#GAL-809',
          verifiedBy: 'Eng. TO J.K. Perera',
          remarks: 'Pier 1 & Pier 2 concrete pour certified up to crest level RL +14.2m',
        },
        {
          id: 'ipc-3',
          ipcNumber: 'IPC #03 (Current)',
          status: 'UNDER DE REVIEW',
          certifiedDate: '09 Mar 2026',
          amount: 18250000,
          verifiedBy: 'TO Awaiting Director Sign',
          remarks: 'Canal lining Ch. 1+000 to 1+760 submitted for valuation review',
        },
      ]
    : [
        {
          id: `ipc-${p.id}-1`,
          ipcNumber: 'IPC #01 (Interim)',
          status: 'PAID',
          certifiedDate: '15 Jan 2026',
          amount: Math.round(contractSum * 0.28),
          paidDate: '22 Jan 2026',
          voucherNumber: `#${p.districtSlug.slice(0, 3).toUpperCase()}-412`,
          verifiedBy: p.engineer,
          remarks: 'Initial mobilization & foundation certification',
        },
        {
          id: `ipc-${p.id}-2`,
          ipcNumber: 'IPC #02 (Interim)',
          status: p.financialProgress > 40 ? 'PAID' : 'UNDER DE REVIEW',
          certifiedDate: '28 Feb 2026',
          amount: Math.round(contractSum * (p.financialProgress > 40 ? 0.25 : 0.15)),
          paidDate: p.financialProgress > 40 ? '05 Mar 2026' : undefined,
          voucherNumber: p.financialProgress > 40 ? `#${p.districtSlug.slice(0, 3).toUpperCase()}-509` : undefined,
          verifiedBy: p.engineer,
          remarks: 'Mid-term structural progress interim valuation',
        },
      ];

  const defaultSiteOrders: SiteOrderDirective[] = isBaddegama
    ? [
        {
          id: 'so-1',
          referenceNo: 'SP/IRR/GAL/BAD/2026/118',
          badge: 'ISSUED TO CONTRACTOR',
          title: 'Approval of 35 Grade Ready-Mix Concrete Pour for Pier 2',
          date: '05 Mar 2026',
          signatory: 'Eng. M.D. Senaratne (DE) | Batch plant slump report verified 120mm',
          detail: 'Concrete pour approved following slump and reinforcement clearance inspections.',
        },
        {
          id: 'so-2',
          referenceNo: 'NCL/GAL/IRR/2026/084',
          badge: 'RECEIVED CONTRACTOR',
          title: 'Notice of delivery schedule for Radial Gate Hoist Arms',
          date: '03 Mar 2026',
          signatory: 'Contractor Project Manager | Staging ETA at Baddegama yard: Mar 18',
          detail: 'Fabricated arms inspected at Colombo mechanical workshop; haulage convoy organized.',
        },
        {
          id: 'so-3',
          referenceNo: 'Site Order Book #14',
          badge: 'MANDATORY ACTION',
          title: 'Dewatering pump capacity to be doubled during weir crest dowel anchoring',
          date: '28 Feb 2026',
          signatory: 'Recorded by: TO J.K. Perera | Standing water level exceeded 150mm threshold',
          detail: 'Contractor instructed to deploy additional 4-inch submersible dewatering pump.',
        },
      ]
    : [
        {
          id: `so-${p.id}-1`,
          referenceNo: `SP/IRR/${p.districtSlug.slice(0, 3).toUpperCase()}/GEN/2026/042`,
          badge: 'ISSUED TO CONTRACTOR',
          title: 'Verification of Structural Quality & Compaction Tests',
          date: '10 Feb 2026',
          signatory: `${p.engineer} | Field density test result certified 98% Proctor`,
          detail: 'Site earthworks cleared for next lift following moisture content verification.',
        },
        {
          id: `so-${p.id}-2`,
          referenceNo: 'Site Order Book #09',
          badge: 'MANDATORY ACTION',
          title: 'Maintain daily rainfall and canal flow records in site register',
          date: '20 Feb 2026',
          signatory: `Recorded by: ${p.assignedTO || 'TO J.K. Perera'}`,
          detail: 'Contractor required to submit weekly rainfall log signed by resident supervisor.',
        },
      ];

  const defaultCompliance: ComplianceCheckItem[] = [
    { id: 'c-1', title: 'Contract Agreement Form', referenceNo: 'AGR/GAL/2026/04', status: 'active' },
    { id: 'c-2', title: 'Performance Security Bond', referenceNo: 'Exp: 31/12/2026', status: 'active' },
    { id: 'c-3', title: 'CAR Insurance Policy', referenceNo: 'SLIC #CAR-99120', status: 'active' },
    { id: 'c-4', title: 'Work Programme (Rev 01)', referenceNo: 'APPROVED (MS Proj)', status: 'active' },
    { id: 'c-5', title: 'CEA Environmental Clearance', referenceNo: 'CEA/SP/2025/ENV', status: 'active' },
    { id: 'c-6', title: 'Batch Plant Calibrations', referenceNo: 'Valid to Q3 2026', status: 'active' },
    { id: 'c-7', title: 'Interim Measurement Sheets', referenceNo: 'Week 10 Verified', status: 'active' },
    { id: 'c-8', title: 'Weekly Safety & PPE Audit', referenceNo: 'Passed (Score 98%)', status: 'active' },
  ];

  const defaultPhotos: ProjectInspectionPhoto[] = [
    {
      id: 'photo-1',
      title: 'Weir Crest Pour #03',
      url: p.coverPhotoUrl || '/districts/galle-thumb.webp',
      capturedDate: '10 Mar 2026',
      signedBy: 'J.K. Perera (ENG-TO- 10-Mar-2026)',
      chainage: 'Ch. 0+120',
    },
    {
      id: 'photo-2',
      title: 'Canal Lining Ch. 1+760',
      url: '/districts/matara-thumb.webp',
      capturedDate: '08 Mar 2026',
      signedBy: 'J.K. Perera (ENG-TO- 08-Mar-2026)',
      chainage: 'Ch. 1+760',
    },
  ];

  const defaultHydrology: HydrologyLog = {
    stationName: isBaddegama ? 'Baddegama Telemetry Stn #09' : `${p.districtName} Basin Telemetry Stn #02`,
    isLive: true,
    riverLevelMeters: 2.68,
    safeMarginMeters: 0.82,
    rainStoppageDays: 6,
    totalPrecipitationMm: 210,
    eotClaimStatus: 'NO ACTIVE CLAIM',
    eotNote: 'Contractor currently deploying additional 4-hour catch-up night shift for radial gate assembly to avoid triggering Extension of Time penalty clauses.',
    clauseReference: 'Sec 44.1',
  };

  return {
    ...p,
    sinhalaTitle:
      p.sinhalaTitle ||
      (isBaddegama
        ? 'බද්දේගම අමුණ ප්‍රතිසංස්කරණය සහ වම් ඉවුර කොන්ක්‍රීට් ඇලරේඛය'
        : `${p.name} - දකුණු පළාත් වාරිමාර්ග සංවර්ධන ව්‍යාපෘතිය`),
    tamilTitle:
      p.tamilTitle ||
      (isBaddegama
        ? 'பத்தேகம அணைக்கட்டு புனரமைப்பு மற்றும் இடது கரை கால்வாய் பணிகள்'
        : `${p.name} - நீர்ப்பாசன புனரமைப்பு திட்டம்`),
    subDivision: p.subDivision || (isBaddegama ? 'Baddegama Sub-Div' : `${p.districtName} Sub-Division`),
    riverBasin:
      p.riverBasin ||
      (p.districtSlug === 'galle'
        ? 'Gin Ganga Basin #44'
        : p.districtSlug === 'matara'
        ? 'Nilwala Ganga Basin #38'
        : 'Walawe & Kirindi Oya Agricultural Command'),
    waterCriticality: p.waterCriticality || 'HIGH WATER CRITICALITY',
    contractorRegNo: p.contractorRegNo || (isBaddegama ? 'C1 / AGR/GAL/2026/04' : `C2 / AGR/${p.districtSlug.toUpperCase()}/2026`),
    assignedTO: p.assignedTO || 'TO: J.K. Perera (ENG-TO-7104)',
    scheduleWindow: p.scheduleWindow || `${p.startDate} - ${p.endDate}`,
    scheduleRevision: p.scheduleRevision || 'Rev 0 | Nil Cost Overrun',
    targetPhysicalProgress: p.targetPhysicalProgress ?? 68.5,
    targetProgress: p.targetProgress ?? p.targetPhysicalProgress ?? 68.5,
    totalContractDays: p.totalContractDays ?? 320,
    daysElapsed: p.daysElapsed ?? 148,
    advanceLimitPercent: p.advanceLimitPercent ?? 20.0,
    advancePaidAmount: p.advancePaidAmount ?? 28500000,
    advanceRecoveredPercent: p.advanceRecoveredPercent ?? 40.0,
    retentionPercent: p.retentionPercent ?? 5.0,
    retentionHeldAmount: p.retentionHeldAmount ?? 4132500,
    boqComponents: p.boqComponents && p.boqComponents.length > 0 ? p.boqComponents : defaultBOQ,
    ipcs: p.ipcs && p.ipcs.length > 0 ? p.ipcs : defaultIPCs,
    siteOrders: p.siteOrders && p.siteOrders.length > 0 ? p.siteOrders : defaultSiteOrders,
    complianceChecklist: p.complianceChecklist && p.complianceChecklist.length > 0 ? p.complianceChecklist : defaultCompliance,
    inspectionPhotos: p.inspectionPhotos && p.inspectionPhotos.length > 0 ? p.inspectionPhotos : defaultPhotos,
    hydrology: p.hydrology || defaultHydrology,
  };
}

export function getHubProjects(opts?: {
  districtSlug?: string;
  year?: number;
  status?: string;
  query?: string;
}): HubProject[] {
  const store = readStore();
  let list = store.projects.map(ensureProjectDossier);

  if (opts?.districtSlug) {
    list = list.filter((p) => p.districtSlug.toLowerCase() === opts.districtSlug!.toLowerCase());
  }
  if (opts?.year) {
    list = list.filter((p) => p.year === opts.year);
  }
  if (opts?.status && opts.status !== 'all') {
    list = list.filter((p) => p.status === opts.status);
  }
  if (opts?.query) {
    const q = opts.query.toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.contractor.toLowerCase().includes(q) ||
        p.engineer.toLowerCase().includes(q),
    );
  }

  return list.sort((a, b) => b.budgetAllocated - a.budgetAllocated);
}

export function getHubProjectById(id: string): HubProject | null {
  const store = readStore();
  const p = store.projects.find((p) => p.id === id || p.code === id);
  if (!p) return null;
  return ensureProjectDossier(p);
}

// ---------------- Dynamic Mutations for Project Engineering Dossier ----------------

function recalculateYearAndDistrictStats(
  store: StoreData,
  districtSlug?: string,
  year?: number
) {
  if (!districtSlug) return;
  const dSlug = districtSlug.toLowerCase();

  // Recalculate year card average progress
  if (year !== undefined) {
    const yearProjects = store.projects.filter(
      (p) => p.districtSlug.toLowerCase() === dSlug && p.year === year
    );
    const yearCard = store.yearCards.find(
      (y) => y.districtSlug.toLowerCase() === dSlug && y.year === year
    );
    if (yearCard && yearProjects.length > 0) {
      const avgPhys = yearProjects.reduce((s, p) => s + (Number(p.physicalProgress) || 0), 0) / yearProjects.length;
      const avgFin = yearProjects.reduce((s, p) => s + (Number(p.financialProgress) || 0), 0) / yearProjects.length;
      yearCard.physicalProgress = Math.round(avgPhys * 10) / 10;
      yearCard.financialProgress = Math.round(avgFin * 10) / 10;
      yearCard.schemesCount = yearProjects.length;
      yearCard.updatedAt = new Date().toISOString();
    }
  }

  // Recalculate district card stats
  const distProjects = store.projects.filter(
    (p) => p.districtSlug.toLowerCase() === dSlug
  );
  const distCard = store.districtCards.find(
    (d) => d.slug.toLowerCase() === dSlug
  );
  if (distCard && distProjects.length > 0) {
    const avgPhys = distProjects.reduce((s, p) => s + (Number(p.physicalProgress) || 0), 0) / distProjects.length;
    const avgFin = distProjects.reduce((s, p) => s + (Number(p.financialProgress) || 0), 0) / distProjects.length;
    distCard.physicalPct = Math.round(avgPhys * 10) / 10;
    distCard.financialPct = Math.round(avgFin * 10) / 10;
    distCard.physicalFinancial = `${distCard.physicalPct}% / ${distCard.financialPct}%`;
    distCard.milestoneCompletion = distCard.physicalPct;
    distCard.milestoneText = `${distCard.physicalPct}% Actual`;
    distCard.activeSchemesCount = distProjects.length;
    distCard.activeSchemesText = `${distProjects.length} Schemes Active`;
    distCard.updatedAt = new Date().toISOString();
  }
}

export function updateProjectBOQ(
  projectId: string,
  boqComponents: BOQComponent[],
  submittedBy?: { name: string; role: string }
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);

  // Dynamic formula: P = sum(Wi * Ci) / 100
  const totalWeight = boqComponents.reduce((sum, b) => sum + (Number(b.weight) || 0), 0);
  const weightedSum = boqComponents.reduce(
    (sum, b) => sum + ((Number(b.weight) || 0) * (Number(b.actualProgress) || 0)) / 100,
    0
  );
  const physicalProgress = Math.round(weightedSum * 10) / 10;

  const updatedComponents = boqComponents.map((b) => ({
    ...b,
    weightedActual: Math.round((((Number(b.weight) || 0) * (Number(b.actualProgress) || 0)) / 100) * 100) / 100,
  }));

  const updated: HubProject = {
    ...current,
    boqComponents: updatedComponents,
    physicalProgress,
    updatedAt: new Date().toISOString(),
    lastUpdatedBy: submittedBy ? `${submittedBy.name} (${submittedBy.role})` : current.lastUpdatedBy,
  };

  store.projects[index] = updated;

  // Log progress update
  if (submittedBy) {
    store.progressLogs.unshift({
      id: `log-${Date.now().toString(36)}`,
      projectId: updated.id,
      physicalProgress,
      financialProgress: updated.financialProgress,
      status: updated.status,
      remarks: `Updated ${boqComponents.length} BOQ components. Weighted Physical Progress: ${physicalProgress}%`,
      submittedBy: submittedBy.name,
      submittedByName: submittedBy.name,
      role: submittedBy.role,
      createdAt: new Date().toISOString(),
    });
  }

  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function addProjectIPC(
  projectId: string,
  ipc: Omit<IPCEntry, 'id'>,
  submittedBy?: { name: string; role: string }
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const newIPC: IPCEntry = {
    ...ipc,
    id: `ipc-${Date.now().toString(36)}`,
  };

  const ipcs = [...(current.ipcs || []), newIPC];

  // Calculate financial figures dynamically
  const paidIPCAmount = ipcs
    .filter((i) => i.status === 'PAID')
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const advancePaid = current.advancePaidAmount ?? 28500000;
  const advanceRecovered = Math.round((advancePaid * (current.advanceRecoveredPercent ?? 40)) / 100);
  const netAdvance = Math.max(0, advancePaid - advanceRecovered);
  const totalDisbursed = paidIPCAmount + netAdvance;

  const budgetUtilised = totalDisbursed;
  const financialProgress =
    current.budgetAllocated > 0
      ? Math.round((totalDisbursed / current.budgetAllocated) * 1000) / 10
      : 0;

  const retentionHeldAmount = Math.round(paidIPCAmount * ((current.retentionPercent ?? 5.0) / 100));

  const updated: HubProject = {
    ...current,
    ipcs,
    budgetUtilised,
    financialProgress,
    retentionHeldAmount,
    updatedAt: new Date().toISOString(),
    lastUpdatedBy: submittedBy ? `${submittedBy.name} (${submittedBy.role})` : current.lastUpdatedBy,
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function addProjectSiteOrder(
  projectId: string,
  order: Omit<SiteOrderDirective, 'id'>
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const newOrder: SiteOrderDirective = {
    ...order,
    id: `so-${Date.now().toString(36)}`,
  };

  const updated: HubProject = {
    ...current,
    siteOrders: [newOrder, ...(current.siteOrders || [])],
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function updateProjectSiteOrder(
  projectId: string,
  orderId: string,
  updates: Partial<SiteOrderDirective>
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const siteOrders = (current.siteOrders || []).map((o) => {
    if (o.id === orderId) {
      return { ...o, ...updates };
    }
    return o;
  });

  const updated: HubProject = {
    ...current,
    siteOrders,
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function deleteProjectSiteOrder(
  projectId: string,
  orderId: string
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const siteOrders = (current.siteOrders || []).filter((o) => o.id !== orderId);

  const updated: HubProject = {
    ...current,
    siteOrders,
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function updateProjectIPC(
  projectId: string,
  ipcId: string,
  updates: Partial<IPCEntry>,
  submittedBy?: { name: string; role: string }
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const ipcs = (current.ipcs || []).map((ipc) => {
    if (ipc.id === ipcId) {
      return { ...ipc, ...updates };
    }
    return ipc;
  });

  const paidIPCAmount = ipcs
    .filter((i) => i.status === 'PAID')
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const advancePaid = current.advancePaidAmount ?? 28500000;
  const advanceRecovered = Math.round((advancePaid * (current.advanceRecoveredPercent ?? 40)) / 100);
  const netAdvance = Math.max(0, advancePaid - advanceRecovered);
  const totalDisbursed = paidIPCAmount + netAdvance;

  const budgetUtilised = totalDisbursed;
  const financialProgress =
    current.budgetAllocated > 0
      ? Math.round((totalDisbursed / current.budgetAllocated) * 1000) / 10
      : 0;

  const retentionHeldAmount = Math.round(paidIPCAmount * ((current.retentionPercent ?? 5.0) / 100));

  const updated: HubProject = {
    ...current,
    ipcs,
    budgetUtilised,
    financialProgress,
    retentionHeldAmount,
    updatedAt: new Date().toISOString(),
    lastUpdatedBy: submittedBy ? `${submittedBy.name} (${submittedBy.role})` : current.lastUpdatedBy,
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function deleteProjectIPC(
  projectId: string,
  ipcId: string,
  submittedBy?: { name: string; role: string }
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const ipcs = (current.ipcs || []).filter((ipc) => ipc.id !== ipcId);

  const paidIPCAmount = ipcs
    .filter((i) => i.status === 'PAID')
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const advancePaid = current.advancePaidAmount ?? 28500000;
  const advanceRecovered = Math.round((advancePaid * (current.advanceRecoveredPercent ?? 40)) / 100);
  const netAdvance = Math.max(0, advancePaid - advanceRecovered);
  const totalDisbursed = paidIPCAmount + netAdvance;

  const budgetUtilised = totalDisbursed;
  const financialProgress =
    current.budgetAllocated > 0
      ? Math.round((totalDisbursed / current.budgetAllocated) * 1000) / 10
      : 0;

  const retentionHeldAmount = Math.round(paidIPCAmount * ((current.retentionPercent ?? 5.0) / 100));

  const updated: HubProject = {
    ...current,
    ipcs,
    budgetUtilised,
    financialProgress,
    retentionHeldAmount,
    updatedAt: new Date().toISOString(),
    lastUpdatedBy: submittedBy ? `${submittedBy.name} (${submittedBy.role})` : current.lastUpdatedBy,
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function updateProjectHydrology(
  projectId: string,
  updates: Partial<HydrologyLog>
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const updatedHydrology: HydrologyLog = {
    ...(current.hydrology as HydrologyLog),
    ...updates,
  };

  const updated: HubProject = {
    ...current,
    hydrology: updatedHydrology,
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function toggleProjectCompliance(
  projectId: string,
  complianceId: string
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const list = (current.complianceChecklist || []).map((c) => {
    if (c.id === complianceId) {
      return {
        ...c,
        status: c.status === 'active' ? ('pending' as const) : ('active' as const),
      };
    }
    return c;
  });

  const updated: HubProject = {
    ...current,
    complianceChecklist: list,
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function addProjectInspectionPhoto(
  projectId: string,
  photo: Omit<ProjectInspectionPhoto, 'id'>
): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === projectId || p.code === projectId);
  if (index === -1) return null;

  const current = ensureProjectDossier(store.projects[index]);
  const newPhoto: ProjectInspectionPhoto = {
    ...photo,
    id: `photo-${Date.now().toString(36)}`,
  };

  const updated: HubProject = {
    ...current,
    inspectionPhotos: [newPhoto, ...(current.inspectionPhotos || [])],
    coverPhotoUrl: newPhoto.url, // update cover as well
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function addHubProject(input: {
  code: string;
  name: string;
  districtSlug: string;
  year: number;
  contractor: string;
  engineer: string;
  projectType: string;
  budgetAllocated: number;
  startDate?: string;
  endDate?: string;
  status?: HubProject['status'];
  createdBy?: string;
}): HubProject {
  const store = readStore();
  const districtName =
    input.districtSlug.charAt(0).toUpperCase() + input.districtSlug.slice(1);

  const defaultThumb =
    input.districtSlug === 'galle'
      ? '/districts/galle-thumb.webp'
      : input.districtSlug === 'matara'
      ? '/districts/matara-thumb.webp'
      : '/districts/hambantota-thumb.webp';

  const newProject: HubProject = {
    id: `prj-${input.districtSlug}-${input.year}-${Date.now().toString(36)}`,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    districtSlug: input.districtSlug.toLowerCase(),
    districtName,
    year: input.year,
    contractor: input.contractor.trim(),
    engineer: input.engineer.trim(),
    projectType: input.projectType.trim() || 'Irrigation',
    budgetAllocated: Number(input.budgetAllocated) || 0,
    budgetUtilised: 0,
    physicalProgress: 0,
    financialProgress: 0,
    status: input.status || 'monitoring',
    startDate: input.startDate || `${input.year}-01-01`,
    endDate: input.endDate || `${input.year}-12-31`,
    coverPhotoUrl: defaultThumb,
    remarks: 'Registered via SPID Monitoring System',
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    lastUpdatedBy: input.createdBy || 'Administrator',
  };

  store.projects.push(newProject);

  // Update scheme count in matching YearCard
  const yearCard = store.yearCards.find(
    (y) => y.districtSlug.toLowerCase() === input.districtSlug.toLowerCase() && y.year === input.year,
  );
  if (yearCard) {
    yearCard.schemesCount = store.projects.filter(
      (p) => p.districtSlug.toLowerCase() === input.districtSlug.toLowerCase() && p.year === input.year,
    ).length;
    yearCard.activeCount = store.projects.filter(
      (p) =>
        p.districtSlug.toLowerCase() === input.districtSlug.toLowerCase() &&
        p.year === input.year &&
        p.status !== 'completed',
    ).length;
    yearCard.updatedAt = new Date().toISOString();
  }

  writeStore(store);
  return newProject;
}

export function updateHubProject(id: string, updates: Partial<HubProject>): HubProject | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === id || p.code === id);
  if (index === -1) return null;

  const existing = store.projects[index];
  const updated: HubProject = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  store.projects[index] = updated;
  recalculateYearAndDistrictStats(store, updated.districtSlug, updated.year);
  writeStore(store);
  return updated;
}

export function deleteHubProject(id: string): boolean {
  const store = readStore();
  const project = store.projects.find((p) => p.id === id || p.code === id);
  if (!project) return false;

  store.projects = store.projects.filter((p) => p.id !== id && p.code !== id);

  // Update scheme count in matching YearCard
  const yearCard = store.yearCards.find(
    (y) => y.districtSlug.toLowerCase() === project.districtSlug.toLowerCase() && y.year === project.year,
  );
  if (yearCard) {
    yearCard.schemesCount = store.projects.filter(
      (p) => p.districtSlug.toLowerCase() === project.districtSlug.toLowerCase() && p.year === project.year,
    ).length;
    yearCard.updatedAt = new Date().toISOString();
  }

  writeStore(store);
  return true;
}

// ---------------- Data Entry operation (TO / Admin / PD) ----------------
export function recordProjectDataEntry(input: {
  projectId: string;
  physicalProgress: number;
  financialProgress?: number;
  status?: string;
  remarks: string;
  submittedBy: string;
  submittedByName: string;
  role: string;
}): { project: HubProject; log: HubProgressLog } | null {
  const store = readStore();
  const index = store.projects.findIndex((p) => p.id === input.projectId || p.code === input.projectId);
  if (index === -1) return null;

  const project = store.projects[index];
  const physical = Math.min(100, Math.max(0, input.physicalProgress));
  const financial =
    input.financialProgress !== undefined
      ? Math.min(100, Math.max(0, input.financialProgress))
      : project.financialProgress;

  project.physicalProgress = physical;
  project.financialProgress = financial;
  project.budgetUtilised = Math.round(project.budgetAllocated * (financial / 100));
  if (input.status) {
    project.status = input.status as HubProject['status'];
  }
  if (input.remarks) {
    project.remarks = input.remarks;
  }
  project.lastUpdatedBy = `${input.submittedByName} (${input.role})`;
  project.updatedAt = new Date().toISOString();

  const log: HubProgressLog = {
    id: `log-${Date.now().toString(36)}`,
    projectId: project.id,
    physicalProgress: physical,
    financialProgress: financial,
    status: project.status,
    remarks: input.remarks || 'Field progress update logged',
    submittedBy: input.submittedBy,
    submittedByName: input.submittedByName,
    role: input.role,
    createdAt: new Date().toISOString(),
  };

  store.progressLogs.unshift(log);

  // Recalculate year card average progress
  const yearProjects = store.projects.filter(
    (p) => p.districtSlug.toLowerCase() === project.districtSlug.toLowerCase() && p.year === project.year,
  );
  const yearCard = store.yearCards.find(
    (y) => y.districtSlug.toLowerCase() === project.districtSlug.toLowerCase() && y.year === project.year,
  );
  if (yearCard && yearProjects.length > 0) {
    const avgPhys = yearProjects.reduce((s, p) => s + p.physicalProgress, 0) / yearProjects.length;
    const avgFin = yearProjects.reduce((s, p) => s + p.financialProgress, 0) / yearProjects.length;
    yearCard.physicalProgress = Math.round(avgPhys * 10) / 10;
    yearCard.financialProgress = Math.round(avgFin * 10) / 10;
    yearCard.updatedAt = new Date().toISOString();
  }

  // Recalculate district card stats
  const distProjects = store.projects.filter(
    (p) => p.districtSlug.toLowerCase() === project.districtSlug.toLowerCase(),
  );
  const distCard = store.districtCards.find(
    (d) => d.slug.toLowerCase() === project.districtSlug.toLowerCase(),
  );
  if (distCard && distProjects.length > 0) {
    const avgPhys = distProjects.reduce((s, p) => s + p.physicalProgress, 0) / distProjects.length;
    const avgFin = distProjects.reduce((s, p) => s + p.financialProgress, 0) / distProjects.length;
    distCard.physicalPct = Math.round(avgPhys * 10) / 10;
    distCard.financialPct = Math.round(avgFin * 10) / 10;
    distCard.physicalFinancial = `${distCard.physicalPct}% / ${distCard.financialPct}%`;
    distCard.milestoneCompletion = distCard.physicalPct;
    distCard.milestoneText = `${distCard.physicalPct}% Actual`;
    distCard.updatedAt = new Date().toISOString();
  }

  writeStore(store);
  return { project, log };
}

export function getProjectProgressLogs(projectId: string): HubProgressLog[] {
  const store = readStore();
  return store.progressLogs.filter((l) => l.projectId === projectId);
}

export function getAllProgressLogs(): HubProgressLog[] {
  const store = readStore();
  return [...store.progressLogs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
