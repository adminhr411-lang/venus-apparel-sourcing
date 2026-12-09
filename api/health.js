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
    const { error } = await supabase.from('workspace_users').select('id').eq('id', access.membership.id).single();
    if (error) throw error;
    return res.status(200).json({ status: 'connected' });
  } catch (err) { console.error('Connection check error:', err); return res.status(500).json({ error: err.message || 'Database connection failed.' }); }
}
