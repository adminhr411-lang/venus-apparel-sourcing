import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Plus, RefreshCcw, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import supabase from '../lib/supabase';
import { apiRequest, apiJson } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import './admin.css';
import './admin-permissions.css';
import './activity.css';
import './signup-requests.css';

type Member = { id: number; user_id: string; user_code: string; email: string; role: 'supreme' | 'admin' | 'member'; active: boolean; created_at: string; permissions: Record<string, boolean> };
type Activity = { id: number; username: string; action: string; resource: string; record_id: number; description: string; created_at: string };
type SignupRequest = { id: number; username: string; created_at: string; status: string };
const displayUsername = (member: Member) => member.email.split('@')[0];
const sections = [
  { id: 'dashboard', label: 'Dashboard', description: 'Business overview and summary' },
  { id: 'orders', label: 'Work Orders', description: 'Order list and commissions' },
  { id: 'sources', label: 'Work Sources', description: 'Source contacts and income' },
  { id: 'factories', label: 'Factories', description: 'Factory partner records' },
  { id: 'cash', label: 'Petty Cash', description: 'Income and expense transactions' },
  { id: 'reports', label: 'Reports', description: 'Reports, export and print' },
];

async function request(method: string, body?: object) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Please sign in again.');
  const res = await apiRequest('/api/members', { method, headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await apiJson<{ error?: string } & Member[]>(res);
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

export default function AdminPanel() {
  const { membership } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState('');
  const [userCodeInput, setUserCodeInput] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [showPassword, setShowPassword] = useState(false);
  const [resetId, setResetId] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [myPassword, setMyPassword] = useState('');
  const [myUsername, setMyUsername] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [activity, setActivity] = useState<Activity[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState('');
  const [activityFilter, setActivityFilter] = useState('all');
  const [pendingRequests, setPendingRequests] = useState<SignupRequest[]>([]);
  const [requestCodes, setRequestCodes] = useState<Record<number, string>>({});
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState('');
  const fetchMembers = useCallback(async () => {
    try { const data: Member[] = await request('GET'); setMembers(data); setSelectedId(previous => data.some(member => member.id === previous && member.role !== 'supreme') ? previous : data.find(member => member.role !== 'supreme')?.id || null); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load users.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { fetchMembers(); }, [fetchMembers]);
  const fetchRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please sign in again.');
      const res = await apiRequest('/api/requests', { headers: { Authorization: `Bearer ${session.access_token}` } });
      const data = await apiJson<SignupRequest[] & { error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Could not load requests.');
      setPendingRequests(data); setRequestsError('');
    } catch (err) { setRequestsError(err instanceof Error ? err.message : 'Could not load requests.'); }
    finally { setRequestsLoading(false); }
  }, []);
  useEffect(() => {
    fetchRequests();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') fetchRequests(); }, 30000);
    return () => window.clearInterval(timer);
  }, [fetchRequests]);
  const fetchActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please sign in again.');
      const res = await apiRequest('/api/activity', { headers: { Authorization: `Bearer ${session.access_token}` } });
      const data = await apiJson<{ error?: string } & Activity[]>(res);
      if (!res.ok) throw new Error(data.error || 'Could not load activity.');
      setActivity(data); setActivityError('');
    } catch (err) { setActivityError(err instanceof Error ? err.message : 'Could not load activity.'); }
    finally { setActivityLoading(false); }
  }, []);
  useEffect(() => { fetchActivity(); }, [fetchActivity]);
  useEffect(() => { if (membership?.email) setMyUsername(membership.email.split('@')[0]); }, [membership?.email]);
  async function createMember(event: React.FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username.trim().toLowerCase()) || username.trim().toLowerCase() === 'owner' || password.length < 8) return setError('Enter a username (3–30 characters) and a password of at least 8 characters.');
    if (!/^[a-z0-9][a-z0-9_-]{2,19}$/.test(userCodeInput.trim().toLowerCase()) || /^usr-\d+$/i.test(userCodeInput.trim())) return setError('Enter a unique User ID, e.g. user005 (3–20 letters, numbers, dashes or underscores).');
    setBusy(true);
    try { await request('POST', { username: username.trim().toLowerCase(), user_code: userCodeInput.trim().toLowerCase(), password, role }); setUsername(''); setUserCodeInput(''); setPassword(''); setRole('member'); setMessage('User created. Their User ID will appear automatically on every entry they add.'); await fetchMembers(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not create user.'); }
    finally { setBusy(false); }
  }
  async function updateMember(id: number, changes: object, success: string) {
    setBusy(true); setError(''); setMessage('');
    try { await request('PUT', { id, ...changes }); setMessage(success); setResetId(null); setNewPassword(''); await fetchMembers(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update user.'); }
    finally { setBusy(false); }
  }
  async function decideRequest(item: SignupRequest, action: 'approve' | 'reject') {
    const code = (requestCodes[item.id] || '').trim().toLowerCase();
    if (action === 'approve' && (!/^[a-z0-9][a-z0-9_-]{2,19}$/.test(code) || /^usr-\d+$/i.test(code))) return setRequestsError('Enter a valid unique User ID before approving.');
    if (action === 'reject' && !window.confirm(`Reject and delete ${item.username}'s request?`)) return;
    setBusy(true); setRequestsError(''); setMessage('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please sign in again.');
      const res = await apiRequest('/api/requests', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ id: item.id, action, user_code: code }) });
      const data = await apiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Could not process request.');
      setMessage(action === 'approve' ? `${item.username} approved. They can now sign in.` : `${item.username}'s request was deleted.`);
      await Promise.all([fetchRequests(), fetchMembers()]);
    } catch (err) { setRequestsError(err instanceof Error ? err.message : 'Could not process request.'); }
    finally { setBusy(false); }
  }
  async function deleteMember(member: Member) {
    if (!window.confirm(`Permanently delete ${displayUsername(member)}? They will no longer be able to sign in.`)) return;
    setBusy(true); setError(''); setMessage('');
    try { await request('DELETE', { id: member.id }); setMessage('User deleted.'); await fetchMembers(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not delete user.'); }
    finally { setBusy(false); }
  }
  async function saveMyLogin(event: React.FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(myUsername.trim().toLowerCase())) return setError('Username must be 3–30 characters.');
    if (myPassword && myPassword.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please sign in again.');
      const res = await apiRequest('/api/owner-credentials', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ username: myUsername.trim().toLowerCase(), password: myPassword }) });
      const data = await apiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Could not save your login.');
      setMyPassword('');
      await supabase.auth.signOut();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save your login.'); }
    finally { setBusy(false); }
  }
  const selectedMember = members.find(member => member.id === selectedId);
  const visibleActivity = activity.filter(log => activityFilter === 'all' || log.username === activityFilter);
  return <div className="admin-layout">
    <section className="panel admin-create"><div className="panel-heading"><div><h2>My Login Credentials</h2><p>Set your own supreme-owner username and password.</p></div><KeyRound size={21}/></div><form className="admin-form" onSubmit={saveMyLogin}><label className="form-field"><span>My username</span><input type="text" minLength={3} maxLength={30} value={myUsername} onChange={e=>setMyUsername(e.target.value)} placeholder="e.g. owner" required /></label><label className="form-field"><span>New password (leave blank to keep current)</span><input type="password" placeholder="At least 8 characters" minLength={8} value={myPassword} onChange={e=>setMyPassword(e.target.value)} /></label><button className="btn btn-primary" type="submit" disabled={busy}>Save My Login</button><p className="admin-hint">After saving, sign in again with your username and new password. No email account is needed.</p></form></section>
    <section className="panel signup-requests"><div className="panel-heading"><div><h2>Account requests</h2><p>Approve new users and assign a User ID, or reject and delete the request.</p></div><button type="button" className="signup-refresh" onClick={fetchRequests} title="Refresh requests" aria-label="Refresh requests"><RefreshCcw size={18}/></button></div>{requestsError && <div className="admin-feedback admin-error">{requestsError}</div>}{requestsLoading ? <div className="admin-loading"><div className="spinner"/> Checking requests...</div> : pendingRequests.length ? <div className="signup-requests-list">{pendingRequests.map(item => <div className="signup-request-row" key={item.id}><div className="signup-request-person"><strong>{item.username}</strong><small>Requested {new Date(item.created_at).toLocaleString('en-GB')}</small></div><div className="signup-request-controls"><input type="text" value={requestCodes[item.id] || ''} onChange={e=>setRequestCodes(prev=>({...prev,[item.id]:e.target.value.toLowerCase()}))} placeholder="User ID e.g. user005" aria-label={`User ID for ${item.username}`} maxLength={20}/><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>decideRequest(item,'approve')}><Check size={14}/> Approve</button><button type="button" className="btn btn-secondary reject" disabled={busy} onClick={()=>decideRequest(item,'reject')}><X size={14}/> Reject</button></div></div>)}</div> : <div className="signup-requests-empty">No pending account requests.</div>}</section>
    <section className="panel admin-create"><div className="panel-heading"><div><h2>Create a user</h2><p>Set their username, User ID and password here.</p></div><ShieldCheck size={21}/></div><form onSubmit={createMember} className="admin-form"><label className="form-field"><span>Username <b>*</b></span><input type="text" minLength={3} maxLength={30} placeholder="e.g. rahim" value={username} onChange={e=>setUsername(e.target.value)} autoComplete="off" required /></label><label className="form-field"><span>User ID <b>*</b></span><input type="text" minLength={3} maxLength={20} placeholder="e.g. user005" value={userCodeInput} onChange={e=>setUserCodeInput(e.target.value.toLowerCase())} autoComplete="off" required /><small className="creator-help">You choose this ID. It will be attached to every entry this user creates.</small></label><label className="form-field"><span>Temporary password <b>*</b></span><div className="admin-password"><input type={showPassword ? 'text' : 'password'} minLength={8} placeholder="At least 8 characters" value={password} onChange={e=>setPassword(e.target.value)} required /><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label><label className="form-field"><span>Access role</span><select value={role} onChange={e=>setRole(e.target.value as 'admin' | 'member')}><option value="member">Contributor — add and edit, no delete</option><option value="admin">Manager — add and edit, no delete</option></select></label><button className="btn btn-primary" type="submit" disabled={busy}><Plus size={17}/> Create User</button><p className="admin-hint">Users can enter and edit data in enabled sections. Only you can delete entries.</p></form></section>
    <section className="panel admin-list"><div className="panel-heading"><div><h2>Team access</h2><p>Manage who can use the Venus workspace.</p></div><div className="admin-count"><Users size={16}/>{members.length} users</div></div>{error && <div className="admin-feedback admin-error">{error}</div>}{message && <div className="admin-feedback admin-success"><Check size={15}/>{message}</div>}{loading ? <div className="admin-loading"><div className="spinner"/> Loading users...</div> : <div className="admin-members">{members.map(member => <div className="admin-member" key={member.id}><div className="admin-member-top"><div className="admin-member-avatar">{displayUsername(member).slice(0,2).toUpperCase()}</div><div className="admin-member-info"><strong>{displayUsername(member)}</strong><small>User ID: {member.user_code} · {member.role === 'supreme' ? 'Supreme owner' : member.role === 'admin' ? 'Manager' : 'Contributor'}</small></div><span className={'admin-status ' + (member.active ? 'enabled' : 'disabled')}>{member.active ? 'Active' : 'Disabled'}</span></div>{member.role !== 'supreme' && <><div className="admin-member-actions"><select aria-label={`Role for ${displayUsername(member)}`} value={member.role} disabled={busy} onChange={e=>updateMember(member.id, { role: e.target.value }, 'Role updated.')}><option value="member">Contributor</option><option value="admin">Manager</option></select><button className="admin-action" disabled={busy} onClick={()=>updateMember(member.id, { active: !member.active }, member.active ? 'Access disabled.' : 'Access enabled.')}>{member.active ? 'Disable' : 'Enable'}</button><button className="admin-action" disabled={busy} onClick={()=>{setResetId(resetId===member.id?null:member.id);setNewPassword('');setError('');}}><KeyRound size={14}/> Reset password</button><button className="admin-action admin-danger" disabled={busy} onClick={()=>deleteMember(member)} title="Delete user"><Trash2 size={15}/></button></div>{resetId === member.id && <form className="admin-reset" onSubmit={e=>{e.preventDefault();if(newPassword.length<8){setError('Password must be at least 8 characters.');return;}updateMember(member.id,{password:newPassword},'Password updated.');}}><input type="password" placeholder="New password (8+ characters)" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={8} required/><button className="btn btn-primary" type="submit" disabled={busy}>Save</button><button type="button" className="admin-dismiss" onClick={()=>setResetId(null)} aria-label="Cancel"><X size={16}/></button></form>}</>}</div>)}</div>}</section>
    <section className="panel admin-permissions"><div className="panel-heading"><div><h2>Section visibility</h2><p>Select a user, then turn each section on or off for their account.</p></div><ShieldCheck size={21}/></div><div className="admin-permissions-body"><label className="form-field"><span>Select user</span><select value={selectedId ?? ''} onChange={e=>setSelectedId(Number(e.target.value))} disabled={busy || !members.some(member => member.role !== 'supreme')}><option value="" disabled>Choose a user</option>{members.filter(member => member.role !== 'supreme').map(member => <option key={member.id} value={member.id}>{displayUsername(member)} {member.active ? '' : '(disabled)'}</option>)}</select></label>{selectedMember ? <div className="permission-grid">{sections.map(section => <div className="permission-row" key={section.id}><div><strong>{section.label}</strong><small>{section.description}</small></div><button type="button" role="switch" aria-checked={selectedMember.permissions[section.id] !== false} aria-label={`${section.label} access for ${displayUsername(selectedMember)}`} className={'permission-switch ' + (selectedMember.permissions[section.id] !== false ? 'on' : 'off')} disabled={busy} onClick={()=>updateMember(selectedMember.id, { section: section.id, enabled: selectedMember.permissions[section.id] === false }, `${section.label} access ${selectedMember.permissions[section.id] === false ? 'enabled' : 'disabled'} for ${displayUsername(selectedMember)}.`)}><span className="switch-track"><span className="switch-thumb"/></span><span>{selectedMember.permissions[section.id] !== false ? 'On' : 'Off'}</span></button></div>)}<div className="permission-row"><div><strong>Admin Panel</strong><small>Reserved for the supreme owner</small></div><span className="permission-locked">Owner only</span></div></div> : <p className="admin-hint">Create a user to manage section access.</p>}</div></section>
    <section className="panel activity-panel"><div className="panel-heading"><div><h2>User Activity Log</h2><p>See who created, edited or deleted each business entry. Showing the latest 200 actions.</p></div><ShieldCheck size={21}/></div><div className="activity-toolbar"><select aria-label="Filter activity by user" value={activityFilter} onChange={e=>setActivityFilter(e.target.value)}><option value="all">All users</option>{[...new Set(activity.map(log => log.username))].map(name => <option key={name} value={name}>{name}</option>)}</select><button className="btn btn-secondary" onClick={fetchActivity} disabled={activityLoading}><RefreshCcw size={14}/> Refresh Log</button></div>{activityError && <div className="admin-feedback admin-error">{activityError}</div>}{activityLoading ? <div className="admin-loading"><div className="spinner"/> Loading activity...</div> : visibleActivity.length ? <div className="table-scroll"><table><thead><tr><th>Date &amp; Time</th><th>User</th><th>Action</th><th>Section</th><th>Entry</th></tr></thead><tbody>{visibleActivity.map(log => <tr key={log.id}><td className="nowrap">{new Date(log.created_at).toLocaleString('en-GB')}</td><td className="activity-user">{log.username}</td><td><span className={'activity-action ' + log.action}>{log.action}</span></td><td>{log.resource}</td><td>{log.description || `#${log.record_id}`}</td></tr>)}</tbody></table></div> : <div className="activity-empty">No activity yet. New entries and edits will appear here.</div>}</section>
    <section className="panel admin-permissions"><div className="panel-heading"><div><h2>Firebase migration</h2><p>Not connected yet — the live app still uses Supabase. Switching databases requires a separate, secured migration.</p></div><ShieldCheck size={21}/></div><div className="admin-permissions-body"><a className="btn btn-secondary" href="/firebase-migration.txt" download="firebase-migration.txt">Download migration checklist</a></div></section>
  </div>;
}
