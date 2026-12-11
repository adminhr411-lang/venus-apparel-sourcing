import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

let local = {};
try {
  local = Object.fromEntries(readFileSync('.env', 'utf8').split('\n').filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => {
    const index = line.indexOf('=');
    return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^['"]|['"]$/g, '')];
  }));
} catch { /* Use environment variables if no local .env file exists. */ }
const url = process.env.VITE_SUPABASE_URL || local.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY || local.VITE_SUPABASE_ANON_KEY;
if (!url || !key) { console.error('Database check needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'); process.exit(1); }
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const tables = ['workspace_users', 'workspace_user_codes', 'workspace_permissions', 'sources', 'source_refs', 'source_ref_phones', 'factories', 'orders', 'order_details', 'order_schedule', 'order_items', 'transactions', 'entry_creators', 'activity_logs', 'signup_requests'];
const checks = await Promise.all(tables.map(async table => ({ table, ...(await client.from(table).select('id').limit(1)) })));
let failed = false;
for (const { table, error } of checks) {
  if (error) { failed = true; console.error(`FAIL ${table}: ${error.message}`); }
  else console.log(`OK   ${table}`);
}
console.log(failed ? 'Database schema needs attention.' : `Supabase connection and all ${tables.length} required tables verified.`);
if (failed) process.exitCode = 1;
