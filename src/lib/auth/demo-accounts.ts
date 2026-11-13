import type { AccountStatus } from './status';
import type { Role } from './roles';

export type SeedAccount = {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
  designation: string;
  district: string;
  phone: string;
  status: AccountStatus;
  blockedReason?: string;
};

/**
 * Seeded identities for local demonstrations only. Real deployments use
 * Supabase Auth accounts created through the public registration workflow.
 */
export const DEMO_ACCOUNTS: SeedAccount[] = [
  {
    id: 'demo-admin',
    email: 'jayasuriya@spid.gov.lk',
    password: 'SouthernWater@2026',
    fullName: 'K. Jayasuriya',
    role: 'provincial_director',
    designation: 'Provincial Director',
    district: '',
    phone: '771234001',
    status: 'active',
  },
  {
    id: 'demo-admin-galle',
    email: 'chaminda.rajapaksa@spid.gov.lk',
    password: 'Admin@2026',
    fullName: 'C. Rajapaksa',
    role: 'admin',
    designation: 'Administrator — Galle',
    district: 'Galle',
    phone: '771234002',
    status: 'active',
  },
  {
    id: 'demo-officer',
    email: 'nimal.fernando@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'N. Fernando',
    role: 'technical_officer',
    designation: 'Technical Officer — Matara',
    district: 'Matara',
    phone: '771234003',
    status: 'active',
  },
  {
    id: 'demo-officer-galle',
    email: 'kasun.silva@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'K. Silva',
    role: 'technical_officer',
    designation: 'Technical Officer — Galle',
    district: 'Galle',
    phone: '771234004',
    status: 'active',
  },
  {
    id: 'demo-pending',
    email: 'dilani.perera@spid.gov.lk',
    password: 'Pending@2026',
    fullName: 'D. Perera',
    role: 'technical_officer',
    designation: 'Engineering Assistant — Hambantota',
    district: 'Hambantota',
    phone: '771234005',
    status: 'pending',
  },
  {
    id: 'demo-blocked',
    email: 'ruwan.jayawardena@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'R. Jayawardena',
    role: 'technical_officer',
    designation: 'Technical Officer — Galle',
    district: 'Galle',
    phone: '771234006',
    status: 'blocked',
    blockedReason: 'Too many failed sign-in attempts',
  },
];
