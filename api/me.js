import supabase from './db-client.js';
import { requireAccess, SECTIONS } from '../server-lib/access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res);
    if (!access) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    if (req.query?.health === '1') {
      const tables = ['workspace_users', 'workspace_user_codes', 'workspace_permissions', 'sources', 'source_refs', 'source_ref_phones', 'factories', 'orders', 'order_details', 'order_schedule', 'order_items', 'transactions', 'entry_creators', 'activity_logs', 'signup_requests'];
      const checks = await Promise.all(tables.map(table => supabase.from(table).select('id').limit(1)));
      checks.forEach((result, index) => { if (result.error) throw new Error(`${tables[index]}: ${result.error.message}`); });
      return res.status(200).json({ status: 'connected', tablesChecked: tables.length });
    }
    const { data: settings, error } = await supabase.from('workspace_permissions').select('section, enabled').eq('membership_id', access.membership.id);
    if (error) throw error;
    const permissions = Object.fromEntries(SECTIONS.map(section => [section, access.membership.role === 'supreme' ? true : settings.find(setting => setting.section === section)?.enabled ?? true]));
    return res.status(200).json({ ...access.membership, permissions });
  } catch (err) { console.error('Me API error:', err); return res.status(500).json({ error: err.message }); }
}
