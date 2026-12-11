import supabase from './db-client.js';
import { requireAccess } from '../server-lib/access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res, 'supreme');
    if (!access) return;
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('signup_requests').select('*').eq('status', 'pending').order('id', { ascending: false });
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'PUT') {
      const { id, action, user_code } = req.body || {};
      const { data: request, error: requestError } = await supabase.from('signup_requests').select('*').eq('id', id).eq('status', 'pending').maybeSingle();
      if (requestError) throw requestError;
      if (!request) return res.status(404).json({ error: 'Pending request not found.' });
      if (action === 'reject') {
        const { error: deleteAuthError } = await supabase.auth.admin.deleteUser(request.auth_user_id);
        if (deleteAuthError) throw deleteAuthError;
        const { error: deleteError } = await supabase.from('signup_requests').delete().eq('id', id);
        if (deleteError) throw deleteError;
        return res.status(200).json({ ok: true });
      }
      if (action !== 'approve') return res.status(400).json({ error: 'Invalid action.' });
      const code = String(user_code || '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9_-]{2,19}$/.test(code) || /^usr-\d+$/i.test(code)) return res.status(400).json({ error: 'Enter a valid User ID (3–20 characters).' });
      const { data: taken, error: checkError } = await supabase.from('workspace_user_codes').select('id').eq('user_code', code).maybeSingle();
      if (checkError) throw checkError;
      if (taken) return res.status(400).json({ error: 'This User ID is already in use.' });
      const email = `${request.username}@users.venusapparelsourcing.com`;
      const { data: existing, error: existingError } = await supabase.from('workspace_users').select('id').eq('user_id', request.auth_user_id).maybeSingle();
      if (existingError) throw existingError;
      if (existing) return res.status(400).json({ error: 'This account has already been approved.' });
      const { data: member, error: memberError } = await supabase.from('workspace_users').insert({ user_id: request.auth_user_id, email, role: 'member', active: true }).select('*').single();
      if (memberError) throw memberError;
      const { error: codeError } = await supabase.from('workspace_user_codes').insert({ membership_id: member.id, user_code: code }).select('*').single();
      if (codeError) { await supabase.from('workspace_users').delete().eq('id', member.id); throw codeError; }
      const { error: statusError } = await supabase.from('signup_requests').update({ status: 'approved' }).eq('id', id).select('*').single();
      if (statusError) throw statusError;
      return res.status(200).json({ ok: true, member });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { console.error('Signup requests API error:', err); return res.status(500).json({ error: err.message }); }
}
