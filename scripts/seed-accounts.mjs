/**
 * Creates the local test identities in Supabase Auth + profiles.
 *
 *   npm run seed:accounts
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in
 * .env.local. Safe to re-run: existing users are updated, not duplicated.
 * Remove these accounts before the production rollout.
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ACCOUNTS = [
  {
    email: 'jayasuriya@spid.gov.lk',
    password: 'SouthernWater@2026',
    fullName: 'K. Jayasuriya',
    phone: '771234001',
    role: 'provincial_director',
    district: null,
    designation: 'Provincial Director',
    status: 'active',
  },
  {
    email: 'chaminda.rajapaksa@spid.gov.lk',
    password: 'Admin@2026',
    fullName: 'C. Rajapaksa',
    phone: '771234002',
    role: 'admin',
    district: 'Galle',
    designation: 'Administrator — Galle',
    status: 'active',
  },
  {
    email: 'nimal.fernando@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'N. Fernando',
    phone: '771234003',
    role: 'technical_officer',
    district: 'Matara',
    designation: 'Technical Officer — Matara',
    status: 'active',
  },
  {
    email: 'kasun.silva@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'K. Silva',
    phone: '771234004',
    role: 'technical_officer',
    district: 'Galle',
    designation: 'Technical Officer — Galle',
    status: 'active',
  },
  {
    email: 'dilani.perera@spid.gov.lk',
    password: 'Pending@2026',
    fullName: 'D. Perera',
    phone: '771234005',
    role: 'technical_officer',
    district: 'Hambantota',
    designation: 'Engineering Assistant — Hambantota',
    status: 'pending',
  },
  {
    email: 'ruwan.jayawardena@spid.gov.lk',
    password: 'Officer@2026',
    fullName: 'R. Jayawardena',
    phone: '771234006',
    role: 'technical_officer',
    district: 'Galle',
    designation: 'Technical Officer — Galle',
    status: 'blocked',
    blockedReason: 'Too many failed sign-in attempts',
    failedAttempts: 5,
  },
];

async function listAllUsers() {
  const users = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 200) return users;
  }
}

async function main() {
  const existing = await listAllUsers();
  const byEmail = new Map(existing.map((user) => [user.email?.toLowerCase(), user]));
  const now = new Date().toISOString();

  const pd = existing.find((user) => user.email?.toLowerCase() === ACCOUNTS[0].email);
  const approvedBy = pd?.id ?? null;
  const results = [];

  for (const account of ACCOUNTS) {
    const metadata = {
      full_name: account.fullName,
      phone: account.phone,
      designation: account.designation,
      role: account.role,
      district: account.district ?? '',
    };

    let user = byEmail.get(account.email.toLowerCase());

    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
        app_metadata: { role: account.role },
        user_metadata: metadata,
      });
      if (error) throw new Error(`${account.email}: ${error.message}`);
      user = data.user;
    } else {
      const { error } = await admin.auth.admin.updateUserById(user.id, {
        password: account.password,
        email_confirm: true,
        app_metadata: { ...(user.app_metadata ?? {}), role: account.role },
        user_metadata: { ...(user.user_metadata ?? {}), ...metadata },
      });
      if (error) throw new Error(`${account.email}: ${error.message}`);
    }

    const profile = {
      id: user.id,
      email: account.email,
      full_name: account.fullName,
      phone: account.phone,
      designation: account.designation,
      district: account.district,
      role: account.role,
      status: account.status,
      failed_attempts: account.failedAttempts ?? 0,
      last_failed_at: null,
      blocked_at: account.status === 'blocked' ? now : null,
      blocked_reason: account.blockedReason ?? null,
      approved_by: account.status === 'active' ? approvedBy : null,
      approved_at: account.status === 'active' ? now : null,
    };

    const { error: profileError } = await admin
      .from('profiles')
      .upsert(profile, { onConflict: 'id' });
    if (profileError) throw new Error(`${account.email} profile: ${profileError.message}`);

    results.push({ ...account, id: user.id });
  }

  console.log('\nSeeded test accounts\n');
  console.log('status    role                district      email');
  console.log('--------  ------------------  ------------  -----------------------------------');
  for (const row of results) {
    console.log(
      `${row.status.padEnd(8)}  ${row.role.padEnd(18)}  ${(row.district ?? '—').padEnd(12)}  ${row.email}`,
    );
  }
  console.log('\nPasswords (test only):');
  for (const row of results) console.log(`  ${row.email}  ${row.password}`);
  console.log('\nDelete these accounts before the production rollout.\n');
}

main().catch((error) => {
  console.error(`\nSeeding failed: ${error.message}\n`);
  process.exit(1);
});
