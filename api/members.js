import supabase from './db-client.js';
import { requireAccess, SECTIONS } from '../server-lib/access.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res, 'supreme');
    if (!access) return;
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('workspace_users').select('*').order('id', { ascending: true });
      if (error) throw error;
      const { data: settings, error: settingsError } = await supabase.from('workspace_permissions').select('membership_id, section, enabled');
      if (settingsError) throw settingsError;
      const { data: codes, error: codesError } = await supabase.from('workspace_user_codes').select('membership_id, user_code');
      if (codesError) throw codesError;
      return res.status(200).json(data.map(member => ({ ...member, user_code: codes.find(code => code.membership_id === member.id)?.user_code || `USR-${String(member.id).padStart(4, '0')}`, permissions: Object.fromEntries(SECTIONS.map(section => [section, member.role === 'supreme' ? true : settings.find(setting => setting.membership_id === member.id && setting.section === section)?.enabled ?? true])) })));
    }
    if (req.method === 'POST') {
      const { username, password, role, user_code } = req.body || {};
      const cleanUsername = String(username || '').trim().toLowerCase();
      const cleanCode = String(user_code || '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(cleanUsername) || cleanUsername === 'owner' || typeof password !== 'string' || password.length < 8 || !['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Enter a valid username (3–30 characters), password (8+ characters) and role.' });
      if (!/^[a-z0-9][a-z0-9_-]{2,19}$/.test(cleanCode) || /^usr-\d+$/i.test(cleanCode)) return res.status(400).json({ error: 'Enter a unique User ID (3–20 letters/numbers, hyphens or underscores). usr-numbers are reserved.' });
      const { data: taken, error: checkError } = await supabase.from('workspace_user_codes').select('id').eq('user_code', cleanCode).maybeSingle();
      if (checkError) throw checkError;
      if (taken) return res.status(400).json({ error: 'This User ID is already in use.' });
      const cleanEmail = `${cleanUsername}@users.venusapparelsourcing.com`;
      const { data: created, error: createError } = await supabase.auth.admin.createUser({ email: cleanEmail, password, email_confirm: true });
      if (createError) return res.status(400).json({ error: createError.message });
      const { data, error } = await supabase.from('workspace_users').insert({ user_id: created.user.id, email: cleanEmail, role, active: true }).select('*').single();
      if (error) { await supabase.auth.admin.deleteUser(created.user.id); throw error; }
      const { error: codeError } = await supabase.from('workspace_user_codes').insert({ membership_id: data.id, user_code: cleanCode }).select('*').single();
      if (codeError) { await supabase.from('workspace_users').delete().eq('id', data.id); await supabase.auth.admin.deleteUser(created.user.id); throw codeError; }
      return res.status(201).json({ ...data, user_code: cleanCode });
    }
    if (req.method === 'PUT') {
      const { id, role, active, password, section, enabled } = req.body || {};
      if (!id) return res.status(400).json({ error: 'User ID is required.' });
      const { data: target, error: targetError } = await supabase.from('workspace_users').select('*').eq('id', id).maybeSingle();
      if (targetError) throw targetError;
      if (!target) return res.status(404).json({ error: 'User not found.' });
      if (target.role === 'supreme') return res.status(403).json({ error: 'The supreme owner cannot be changed here.' });
      if (section !== undefined) {
        if (!SECTIONS.includes(section) || typeof enabled !== 'boolean') return res.status(400).json({ error: 'Invalid section permission.' });
        const { data: existing, error: findError } = await supabase.from('workspace_permissions').select('id').eq('membership_id', target.id).eq('section', section).maybeSingle();
        if (findError) throw findError;
        const query = existing ? supabase.from('workspace_permissions').update({ enabled }).eq('id', existing.id) : supabase.from('workspace_permissions').insert({ membership_id: target.id, section, enabled });
        const { data: setting, error: settingError } = await query.select('*').single();
        if (settingError) throw settingError;
        return res.status(200).json(setting);
      }
      if (password !== undefined) {
        if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
        const { error: passwordError } = await supabase.auth.admin.updateUserById(target.user_id, { password });
        if (passwordError) throw passwordError;
        return res.status(200).json(target);
      }
      const update = {};
      if (role !== undefined) { if (!['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Invalid role.' }); update.role = role; }
      if (active !== undefined) { if (typeof active !== 'boolean') return res.status(400).json({ error: 'Invalid access status.' }); update.active = active; }
      if (!Object.keys(update).length) return res.status(400).json({ error: 'Nothing to update.' });
      const { data, error } = await supabase.from('workspace_users').update(update).eq('id', id).select('*').single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      const { data: target, error: targetError } = await supabase.from('workspace_users').select('*').eq('id', id).maybeSingle();
      if (targetError) throw targetError;
      if (!target) return res.status(404).json({ error: 'User not found.' });
      if (target.role === 'supreme') return res.status(403).json({ error: 'The supreme owner cannot be deleted.' });
      const { error } = await supabase.from('workspace_users').delete().eq('id', id);
      if (error) throw error;
      const { error: deleteError } = await supabase.auth.admin.deleteUser(target.user_id);
      if (deleteError) throw deleteError;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { console.error('Members API error:', err); return res.status(500).json({ error: err.message }); }
}
