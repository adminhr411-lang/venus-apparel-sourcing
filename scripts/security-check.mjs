import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

let local = {};
try {
  local = Object.fromEntries(readFileSync('.env', 'utf8').split('\n').filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => {
    const index = line.indexOf('=');
    return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^['"]|['"]$/g, '')];
  }));
} catch { /* Use the environment provided by the hosting platform. */ }
const url = process.env.VITE_SUPABASE_URL || local.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY || local.VITE_SUPABASE_ANON_KEY;
if (!url || !key) { console.error('Missing public Supabase URL/key for the security check.'); process.exit(1); }
const anonymous = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
let unsafe = false;
for (const table of ['workspace_users', 'sources', 'factories', 'orders', 'transactions', 'signup_requests']) {
  const { data, error } = await anonymous.from(table).select('id').limit(1);
  if (error) { unsafe = true; console.error(`FAIL ${table}: could not verify anonymous access (${error.message}).`); continue; }
  if (data?.length) { unsafe = true; console.error(`UNSAFE ${table}: anonymous visitors can read records.`); }
  else console.log(`OK ${table}: anonymous query returned no records.`);
}
if (unsafe) {
  console.error('GO-LIVE BLOCKER: Enable Row Level Security on the business tables in the Supabase Dashboard and re-run this check before entering private data.');
  process.exitCode = 1;
} else console.log('Anonymous-read check passed. Review all RLS policies and authenticated access before going live.');
