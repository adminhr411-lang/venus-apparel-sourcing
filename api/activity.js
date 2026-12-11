import supabase from './db-client.js';
import { requireAccess } from '../server-lib/access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res, 'supreme');
    if (!access) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const { data, error } = await supabase.from('activity_logs').select('*').order('id', { ascending: false }).limit(200);
    if (error) throw error;
    return res.status(200).json(data);
  } catch (err) { console.error('Activity API error:', err); return res.status(500).json({ error: err.message }); }
}
