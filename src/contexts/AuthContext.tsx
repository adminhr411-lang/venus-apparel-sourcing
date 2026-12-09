import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { apiRequest, apiJson } from '../lib/api';

export type Membership = { id: number; user_id: string; user_code: string; email: string; role: 'supreme' | 'admin' | 'member'; active: boolean; permissions: Record<string, boolean> };
type AuthState = { user: User | null; session: Session | null; membership: Membership | null; loading: boolean; accessError: string };
const AuthContext = createContext<AuthState>({ user: null, session: null, membership: null, loading: true, accessError: '' });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [checkedToken, setCheckedToken] = useState('');
  const [accessError, setAccessError] = useState('');
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) { setSession(data.session); setLoading(false); } }).catch(() => { if (active) setLoading(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => { if (active) { setSession(nextSession); setLoading(false); } });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!session) { setMembership(null); setCheckedToken(''); setAccessError(''); return; }
    let active = true;
    const token = session.access_token;
    const refresh = () => {
      let revoked = false;
      return apiRequest('/api/me', { headers: { Authorization: `Bearer ${token}` } }).then(async res => {
      const data = await apiJson<Membership & { error?: string }>(res);
      if (!res.ok) { revoked = res.status === 401 || res.status === 403; throw new Error(data.error || 'Access denied.'); }
      if (active) { setMembership(data); setAccessError(''); }
    }).catch(err => { if (active) { if (revoked) setMembership(null); setAccessError(err instanceof Error ? err.message : 'Could not check access.'); } }).finally(() => { if (active) setCheckedToken(token); });
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [session?.access_token]);
  return <AuthContext.Provider value={{ user: session?.user ?? null, session, membership, loading: loading || (!!session && checkedToken !== session.access_token), accessError }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
