import type { AccountStatus } from './status';
import type { Role } from './roles';

export type SeedAccount = {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
  designation: string;
  division: string;
  status: AccountStatus;
  blockedReason?: string;
};

/**
 * Seeded identities for local demonstrations only. Real deployments use
 * Supabase Auth accounts created by the Provincial Director's Office.
 */
export const DEMO_ACCOUNTS: SeedAccount[] = [
  {
    id: 'demo-admin',
    email: 'jayasuriya@spid.gov.lk',
    password: 'SouthernWater@2026',
    fullName: 'K. Jayasuriya',
    role: 'admin',
    designation: "Provincial Director's Office, Galle",
    division: "Provincial Director's Office",
    status: 'active',
  },
  {
    id: 'demo-officer',
    email: 'nimal.fernando@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'N. Fernando',
    role: 'technical_officer',
    designation: 'Technical Officer — Matara DEO',
    division: 'Matara DEO',
    status: 'active',
  },
  {
    id: 'demo-officer-galle',
    email: 'kasun.silva@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'K. Silva',
    role: 'technical_officer',
    designation: 'Technical Officer — Galle DEO',
    division: 'Galle DEO',
    status: 'active',
  },
  {
    id: 'demo-pending',
    email: 'dilani.perera@spid.gov.lk',
    password: 'Pending@2026',
    fullName: 'D. Perera',
    role: 'technical_officer',
    designation: 'Engineering Assistant — Hambantota DEO',
    division: 'Hambantota DEO',
    status: 'pending',
  },
  {
    id: 'demo-blocked',
    email: 'ruwan.jayawardena@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'R. Jayawardena',
    role: 'technical_officer',
    designation: 'Technical Officer — Galle DEO',
    division: 'Galle DEO',
    status: 'blocked',
    blockedReason: 'Too many failed sign-in attempts',
  },
];

export const DIVISIONS = [
  "Provincial Director's Office",
  'Galle DEO',
  'Matara DEO',
  'Hambantota DEO',
] as const;

export const DESIGNATIONS = [
  'Provincial Director',
  'Deputy Director (Technical)',
  'Chief Engineer',
  'Irrigation Engineer',
  'Technical Officer',
  'Engineering Assistant',
  'ICT Officer',
] as const;
