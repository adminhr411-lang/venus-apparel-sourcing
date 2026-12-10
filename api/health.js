import supabase from './db-client.js';
import { requireAccess } from './access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res);
    if (!access) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const tables = ['workspace_users', 'sources', 'factories', 'orders', 'transactions'];
    const checks = await Promise.all(tables.map(table => supabase.from(table).select('id').limit(1)));
    checks.forEach((result, index) => { if (result.error) throw new Error(`${tables[index]}: ${result.error.message}`); });
    return res.status(200).json({ status: 'connected', tablesChecked: tables.length });
  } catch (err) { console.error('Connection check error:', err); return res.status(500).json({ error: err.message || 'Database connection failed.' }); }
}
