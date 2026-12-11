import supabase from './db-client.js';
import { requireAccess } from '../server-lib/access.js';
import { recordActivity } from '../server-lib/activity-log.js';
import { listCreators, saveCreator, removeCreator } from '../server-lib/entry-creator.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res, req.method === 'GET' ? 'read' : req.method === 'DELETE' ? 'delete' : 'write', 'cash');
    if (!access) return;
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('transactions').select('*').order('entry_date', { ascending: false }).order('id', { ascending: false });
      if (error) throw error;
      const creators = await listCreators('transactions');
      return res.status(200).json(data.map(item => ({ ...item, creator_code: creators.find(entry => entry.record_id === item.id)?.creator_code || '', creator_username: creators.find(entry => entry.record_id === item.id)?.creator_username || '' })));
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      const { id, type, category, amount, source_id, order_id, note, entry_date, creator_code } = req.body || {};
      if (!['income', 'expense'].includes(type) || !category?.trim() || !amount || Number(amount) <= 0 || !entry_date) return res.status(400).json({ error: 'Please enter valid transaction details.' });
      if (req.method === 'PUT' && !id) return res.status(400).json({ error: 'ID is required.' });
      const payload = { type, category: category.trim(), amount: Number(amount), source_id: source_id ? Number(source_id) : null, order_id: order_id ? Number(order_id) : null, note: note || '', entry_date };
      const query = req.method === 'POST' ? supabase.from('transactions').insert(payload) : supabase.from('transactions').update(payload).eq('id', id);
      const { data, error } = await query.select('*').single();
      if (error) throw error;
      await saveCreator(access, 'transactions', data.id, access.membership.role === 'supreme' ? creator_code : null, req.method === 'POST');
      await recordActivity(access, 'Petty Cash', req.method === 'POST' ? 'created' : 'updated', data.id, `${data.category} · ${data.type}`);
      return res.status(req.method === 'POST' ? 201 : 200).json(data);
    }
    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID is required.' });
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
      await removeCreator('transactions', id);
      await recordActivity(access, 'Petty Cash', 'deleted', id, `Transaction #${id}`);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { console.error('Transactions API error:', err); return res.status(500).json({ error: err.message }); }
}
