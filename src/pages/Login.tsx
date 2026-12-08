import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import supabase from '../lib/supabase';
import { usernameToEmail } from '../lib/username';
import { apiRequest, apiJson } from '../lib/api';
import './login.css';

export default function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setNotice('');
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username.trim().toLowerCase())) return setError('Enter your username (at least 3 characters).');
    if (password.length < (mode === 'signup' ? 8 : 6)) return setError(mode === 'signup' ? 'Password must have at least 8 characters.' : 'Password must have at least 6 characters.');
    if (mode === 'signup' && password !== confirmPassword) return setError('Passwords do not match.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = await apiRequest('/api/signup-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.trim().toLowerCase(), password }) });
        const data = await apiJson<{ message?: string; error?: string }>(res);
        if (!res.ok) throw new Error(data.error || 'Could not submit your request.');
        setMode('signin'); setPassword(''); setConfirmPassword(''); setNotice(data.message || 'Request sent. Wait for the supreme owner to approve your account.');
      } else {
        const result = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
        if (result.error) throw result.error;
        if (!result.data.session) throw new Error('Sign in failed. Please try again.');
        const check = await apiRequest('/api/me', { headers: { Authorization: `Bearer ${result.data.session.access_token}` } });
        const access = await apiJson<{ error?: string }>(check);
        if (!check.ok) {
          await supabase.auth.signOut();
          if (check.status === 403) { setNotice('Your account is awaiting approval, or access has been disabled by the supreme owner.'); return; }
          throw new Error(access.error || 'Unable to verify access. Please try again.');
        }
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="auth-page">
    <div className="auth-intro"><div className="auth-brand"><img src="/images/venus-logo.jpg" alt="Venus Apparel Sourcing" /></div><div className="auth-intro-copy"><span className="auth-kicker">YOUR BUSINESS WORKSPACE</span><h1>Every order.<br/>Every commission.<br/><em>All in one place.</em></h1><p>A clear, secure space to manage your sourcing partners, factories, orders and petty cash.</p></div><span className="auth-footnote">VENUS APPAREL SOURCING</span></div>
    <div className="auth-form-side"><div className="auth-card"><div className="auth-card-icon"><LockKeyhole size={23}/></div><span className="auth-kicker">WELCOME TO VENUS</span><h2>{mode === 'signin' ? 'Sign in to your account' : 'Request an account'}</h2><p className="auth-subtitle">{mode === 'signin' ? 'Use your approved username and password. No email needed.' : 'Create a username and password. The supreme owner must approve your request before you can access the workspace.'}</p>
      <form onSubmit={submit}><label className="auth-label">Username<div className="auth-input-wrap"><UserRound size={18}/><input type="text" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Your username" autoComplete="username" required /></div></label><label className="auth-label">Password<div className="auth-input-wrap"><LockKeyhole size={18}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signup' ? 8 : 6} required /><button type="button" className="auth-eye" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>{mode === 'signup' && <label className="auth-label">Confirm password<div className="auth-input-wrap"><LockKeyhole size={18}/><input type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Repeat your password" autoComplete="new-password" minLength={8} required /></div></label>}
      {error && <div className="auth-error">{error}</div>}{notice && <div className="auth-notice">{notice}</div>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Send Approval Request'}<ArrowRight size={18}/></button></form>
      <div className="auth-switch">{mode === 'signin' ? 'New here?' : 'Already approved?'} <button type="button" onClick={()=>{setMode(mode === 'signin' ? 'signup' : 'signin');setError('');setNotice('');setPassword('');setConfirmPassword('');}}>{mode === 'signin' ? 'Request an account' : 'Sign in'}</button></div>
    </div></div>
  </div>;
}
