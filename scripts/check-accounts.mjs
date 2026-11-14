/**
 * Diagnostic: prints role/district/status for the seeded test accounts.
 *   node --env-file=.env.local scripts/check-accounts.mjs
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
const admin = createClient(url, key, { auth: { persistSession: false } });

const emails = [
  'jayasuriya@spid.gov.lk',
  'chaminda.rajapaksa@spid.gov.lk',
  'nimal.fernando@spid.gov.lk',
  'kasun.silva@spid.gov.lk',
  'dilani.perera@spid.gov.lk',
  'ruwan.jayawardena@spid.gov.lk',
];

const { data, error } = await admin
  .from('profiles')
  .select('id,email,role,district,status,failed_attempts')
  .in('email', emails);
if (error) {
  console.log('PROFILES ERR', error.message);
  process.exit(1);
}
for (const p of data) {
  console.log(
    `${p.email} | id=${p.id.slice(0, 8)} role=${p.role} district=${p.district ?? '—'} status=${p.status} attempts=${p.failed_attempts}`,
  );
}
