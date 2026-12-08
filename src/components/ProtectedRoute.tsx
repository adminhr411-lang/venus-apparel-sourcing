import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Login from '../pages/Login';
import supabase from '../lib/supabase';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, membership, loading, accessError } = useAuth();
  if (loading) return <div className="auth-loading"><div className="spinner" /><p>Checking your session...</p></div>;
  if (!user) return <Login />;
  if (!membership) {
    const denied = /does not have access|not approved|disabled/i.test(accessError);
    return <div className="auth-loading"><div className="access-denied" style={{maxWidth:560,padding:28,background:'#fff',borderRadius:12,border:'1px solid #e2eaf2',boxShadow:'0 12px 32px #17395c12'}}><h2>{denied ? 'Workspace access required' : 'Connection problem'}</h2><p>{accessError || 'Unable to check your access right now.'}</p>{!denied && <p style={{fontSize:12,lineHeight:1.7}}>Check that the Vercel deployment includes the <code>api/</code> folder and that its Supabase environment variables are configured.</p>}<button className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button> <button className="btn btn-secondary" onClick={() => supabase.auth.signOut()}>Use another account</button></div></div>;
  }
  return <>{children}</>;
}
