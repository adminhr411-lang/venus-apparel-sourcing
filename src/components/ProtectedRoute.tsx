import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Login from '../pages/Login';
import supabase from '../lib/supabase';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, membership, loading, accessError } = useAuth();
  if (loading) return <div className="auth-loading"><div className="spinner" /><p>Checking your session...</p></div>;
  if (!user) return <Login />;
  if (!membership) return <div className="auth-loading"><div className="access-denied"><h2>Workspace access required</h2><p>{accessError || 'Your account is not approved for this workspace. Please contact the supreme owner.'}</p><button className="btn btn-primary" onClick={() => supabase.auth.signOut()}>Sign out</button></div></div>;
  return <>{children}</>;
}
