import supabase from './db-client.js';
import { requireAccess, SECTIONS } from './access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res);
    if (!access) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const { data: settings, error } = await supabase.from('workspace_permissions').select('section, enabled').eq('membership_id', access.membership.id);
    if (error) throw error;
    const permissions = Object.fromEntries(SECTIONS.map(section => [section, access.membership.role === 'supreme' ? true : settings.find(setting => setting.section === section)?.enabled ?? true]));
    return res.status(200).json({ ...access.membership, permissions });
  } catch (err) { console.error('Me API error:', err); return res.status(500).json({ error: err.message }); }
}
