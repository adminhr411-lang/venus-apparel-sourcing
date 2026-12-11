import supabase from '../api/db-client.js';

export const SECTIONS = ['dashboard', 'orders', 'sources', 'factories', 'cash', 'reports'];

export async function requireAccess(req, res, permission = 'read', section = null) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) { res.status(401).json({ error: 'Please sign in to continue.' }); return null; }
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) { res.status(401).json({ error: 'Invalid or expired session.' }); return null; }
  const { data: membership, error } = await supabase.from('workspace_users').select('*').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!membership || !membership.active) { res.status(403).json({ error: 'Your account does not have access to this workspace.' }); return null; }
  const { data: code, error: codeError } = await supabase.from('workspace_user_codes').select('user_code').eq('membership_id', membership.id).maybeSingle();
  if (codeError) throw codeError;
  membership.user_code = code?.user_code || `USR-${String(membership.id).padStart(4, '0')}`;
  if (permission === 'supreme' && membership.role !== 'supreme') { res.status(403).json({ error: 'Only the supreme owner can manage users.' }); return null; }
  if (permission === 'delete' && membership.role !== 'supreme') { res.status(403).json({ error: 'Only the supreme owner can delete entries.' }); return null; }
  if (section && membership.role !== 'supreme') {
    const { data: setting, error: sectionError } = await supabase.from('workspace_permissions').select('enabled').eq('membership_id', membership.id).eq('section', section).maybeSingle();
    if (sectionError) throw sectionError;
    if (setting?.enabled === false) { res.status(403).json({ error: 'You do not have access to this section.' }); return null; }
  }
  return { user, membership };
}
