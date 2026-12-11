import supabase from './db-client.js';
import { requireAccess } from '../server-lib/access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res, 'supreme');
    if (!access) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { username, password } = req.body || {};
    const cleanUsername = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(cleanUsername)) return res.status(400).json({ error: 'Username must be 3–30 letters, numbers, dots, dashes or underscores.' });
    if (password !== undefined && password !== '' && (typeof password !== 'string' || password.length < 8)) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    const newEmail = cleanUsername === 'owner' ? 'owner@venusapparelsourcing.com' : `${cleanUsername}@users.venusapparelsourcing.com`;
    const changingUsername = newEmail !== access.membership.email;
    if (!changingUsername && !password) return res.status(400).json({ error: 'Enter a new username or password.' });
    if (changingUsername) {
      const { data: existing, error: findError } = await supabase.from('workspace_users').select('id').eq('email', newEmail).maybeSingle();
      if (findError) throw findError;
      if (existing && existing.id !== access.membership.id) return res.status(400).json({ error: 'This username is already taken.' });
    }
    const attributes = { ...(changingUsername ? { email: newEmail, email_confirm: true } : {}), ...(password ? { password } : {}) };
    const { error: updateError } = await supabase.auth.admin.updateUserById(access.user.id, attributes);
    if (updateError) return res.status(400).json({ error: updateError.message });
    if (changingUsername) {
      const { error: memberError } = await supabase.from('workspace_users').update({ email: newEmail }).eq('id', access.membership.id).select('*').single();
      if (memberError) throw memberError;
    }
    return res.status(200).json({ ok: true, username: cleanUsername });
  } catch (err) { console.error('Owner credentials API error:', err); return res.status(500).json({ error: err.message }); }
}
