import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { username, password } = req.body || {};
    const cleanUsername = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(cleanUsername) || cleanUsername === 'owner' || typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Enter a username (3–30 characters) and password (8+ characters).' });
    const email = `${cleanUsername}@users.venusapparelsourcing.com`;
    const { data: existing, error: existingError } = await supabase.from('workspace_users').select('id').eq('email', email).maybeSingle();
    if (existingError) throw existingError;
    const { data: pending, error: pendingError } = await supabase.from('signup_requests').select('id').eq('username', cleanUsername).eq('status', 'pending').maybeSingle();
    if (pendingError) throw pendingError;
    if (existing || pending) return res.status(400).json({ error: 'That username is already in use or awaiting approval.' });
    const { data: created, error: createError } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
    if (createError) return res.status(400).json({ error: 'That username is unavailable. Please choose another.' });
    const { error } = await supabase.from('signup_requests').insert({ auth_user_id: created.user.id, username: cleanUsername, status: 'pending' }).select('*').single();
    if (error) { await supabase.auth.admin.deleteUser(created.user.id); throw error; }
    return res.status(201).json({ message: 'Request submitted. You can sign in after the supreme owner approves it.' });
  } catch (err) { console.error('Signup request error:', err); return res.status(500).json({ error: err.message }); }
}
