import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import supabase from '../lib/supabase';
import { usernameToEmail } from '../lib/username';
import './login.css';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError('');
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username.trim().toLowerCase())) return setError('Enter your username (at least 3 characters).');
    if (password.length < 6) return setError('Password must have at least 6 characters.');
    setBusy(true);
    try {
      const result = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
      if (result.error) throw result.error;
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="auth-page">
    <div className="auth-intro"><div className="auth-brand"><img src="/images/venus-logo.jpg" alt="Venus Apparel Sourcing" /></div><div className="auth-intro-copy"><span className="auth-kicker">YOUR BUSINESS WORKSPACE</span><h1>Every order.<br/>Every commission.<br/><em>All in one place.</em></h1><p>A clear, secure space to manage your sourcing partners, factories, orders and petty cash.</p></div><span className="auth-footnote">VENUS APPAREL SOURCING</span></div>
    <div className="auth-form-side"><div className="auth-card"><div className="auth-card-icon"><LockKeyhole size={23}/></div><span className="auth-kicker">WELCOME TO VENUS</span><h2>Sign in to your account</h2><p className="auth-subtitle">Use the username and password set by the supreme owner. No email needed.</p>
      <form onSubmit={submit}><label className="auth-label">Username<div className="auth-input-wrap"><UserRound size={18}/><input type="text" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Your username" autoComplete="username" required /></div></label><label className="auth-label">Password<div className="auth-input-wrap"><LockKeyhole size={18}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" minLength={6} required /><button type="button" className="auth-eye" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
      {error && <div className="auth-error">{error}</div>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait...' : 'Sign In'}<ArrowRight size={18}/></button></form>
      <div className="auth-switch">Need an account? Ask the supreme owner to create one for you.</div>
    </div></div>
  </div>;
}
