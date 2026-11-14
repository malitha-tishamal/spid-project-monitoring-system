/**
 * Seeds districts, projects, milestones, progress updates and activity for the
 * SPID Project Monitoring module. Idempotent: re-running upserts by unique keys.
 *
 *   npm run seed:monitoring   (uses .env.local service role key)
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.');
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false } });

const DISTRICTS = [
  { slug: 'galle', name: 'Galle', short_code: 'GAL', deo_name: 'Eng. S. Wickramasinghe', sort_order: 1 },
  { slug: 'matara', name: 'Matara', short_code: 'MAT', deo_name: 'Eng. N. Jayawardena', sort_order: 2 },
  { slug: 'hambantota', name: 'Hambantota', short_code: 'HBT', deo_name: 'Eng. R. Karunaratne', sort_order: 3 },
];

const STATUSES = ['on_track', 'monitoring', 'near_completion', 'delayed', 'on_hold'];
const TYPES = ['Irrigation', 'Flood Control', 'Canal', 'Water Supply', 'Drainage'];
const CONTRACTORS = ['Solaris Construction', 'Ceylon Infra Works', 'Ruhunu Builders', 'Southern Civil', 'AquaTech Ltd'];
const ENGINEERS = ['N. Fernando', 'S. Perera', 'K. Silva', 'A. Bandara', 'D. Rathnayake', 'M. Herath'];

const NAMES = [
  'Barrage Rehabilitation', 'Canal Lining', 'Flood Control', 'Irrigation Extension',
  'Water Intake Upgrade', 'Drainage Improvement', 'Tank Renovation', 'Pipeline Replacement',
  'Headworks Construction', 'Command Area Development', 'Escape Channel', 'Division Works',
];
const PREFIX = { galle: 'GAL', matara: 'MAT', hambantota: 'HBT' };

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry(20261115);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (min, max) => min + rnd() * (max - min);

async function upsertDistricts() {
  const map = {};
  for (const d of DISTRICTS) {
    const { data, error } = await admin.from('districts')
      .upsert({ ...d, active: true }, { onConflict: 'slug' })
      .select('id, slug').single();
    if (error) throw new Error(`district ${d.slug}: ${error.message}`);
    map[d.slug] = data.id;
  }
  return map;
}

async function main() {
  const districtIds = await upsertDistricts();
  console.log('Districts:', Object.keys(districtIds).join(', '));

  const projects = [];
  let codeCounter = 1;
  for (const [slug, districtId] of Object.entries(districtIds)) {
    const count = slug === 'galle' ? 17 : slug === 'matara' ? 16 : 14; // 47 total
    for (let i = 0; i < count; i++) {
      const code = `${PREFIX[slug]}/${String(20 + Math.floor(rnd() * 6))}-${String(codeCounter++).padStart(3, '0')}`;
      const status = pick(STATUSES);
      const progress = status === 'near_completion' ? between(75, 98)
        : status === 'delayed' ? between(15, 55)
        : status === 'on_hold' ? between(20, 60)
        : between(25, 90);
      const allocated = Math.round(between(1.5, 12) * 1e8) / 1e8; // LKR 150M–1.2B
      projects.push({
        code,
        name: `${pick(['Nilwala', 'Gin Ganga', 'Kirindi Oya', 'Walawe', 'Madu Ganga', 'Heda Oya', 'Ratgama', 'Arachchikattu'])} ${pick(NAMES)}`,
        district_id: districtId,
        contractor: pick(CONTRACTORS),
        engineer: pick(ENGINEERS),
        project_type: pick(TYPES),
        budget_allocated: allocated,
        budget_utilised: Math.round(allocated * (progress / 100) * between(0.85, 1.05) * 100) / 100,
        physical_progress: Math.round(progress * 10) / 10,
        financial_progress: Math.round(progress * between(0.8, 1.1) * 10) / 10,
        status,
        start_date: `202${4 + Math.floor(rnd() * 3)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-01`,
        end_date: `202${6 + Math.floor(rnd() * 3)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-28`,
      });
    }
  }

  let created = 0;
  for (const p of projects) {
    const { error } = await admin.from('projects')
      .upsert(p, { onConflict: 'code' });
    if (error) console.warn(`project ${p.code}: ${error.message}`);
    else created++;
  }
  console.log(`Projects upserted: ${created}/${projects.length}`);

  // Milestones + a few progress updates + activity for the first projects.
  const { data: rows } = await admin.from('projects').select('id, code, district_id, physical_progress, status');
  const sample = (rows ?? []).slice(0, 20);
  for (const p of sample) {
    const { data: existing } = await admin.from('project_milestones').select('id').eq('project_id', p.id).limit(1);
    if (!existing?.length) {
      const titles = ['Site handover', 'Design approval', 'Earthworks 50%', 'Concrete works', 'Handover & commissioning'];
      for (let i = 0; i < 3; i++) {
        await admin.from('project_milestones').insert({
          project_id: p.id,
          title: pick(titles) + ` ${i + 1}`,
          due_date: new Date(Date.now() + between(-30, 180) * 864e5).toISOString().slice(0, 10),
          completed_at: i === 0 ? new Date(Date.now() - between(10, 60) * 864e5).toISOString() : null,
        });
      }
    }
    const { data: upd } = await admin.from('progress_updates').select('id').eq('project_id', p.id).limit(1);
    if (!upd?.length) {
      const now = Date.now();
      for (let i = 0; i < 3; i++) {
        await admin.from('progress_updates').insert({
          project_id: p.id,
          physical_old: Math.max(0, p.physical_progress - between(5, 20)),
          physical_new: p.physical_progress,
          financial_old: null, financial_new: null,
          status: p.status,
          remarks: 'Periodic progress review',
          state: 'approved',
          reviewed_at: new Date(now - i * 7 * 864e5).toISOString(),
        });
      }
      await admin.from('activity_events').insert({
        project_id: p.id,
        district_id: p.district_id,
        actor_name: pick(ENGINEERS),
        kind: 'progress',
        title: `${p.code}: progress updated to ${p.physical_progress}%`,
        link: `/admin/overview/projects/${p.id}`,
        created_at: new Date(now - Math.floor(rnd() * 48) * 3600e3).toISOString(),
      });
    }
  }
  console.log('Milestones, progress history and activity seeded.');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
