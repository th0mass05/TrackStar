import type { Session } from '@supabase/supabase-js';
import { useEffect, useState, type ReactNode } from 'react';
import { Login } from './pages/Login.tsx';
import { supabase } from './supabase.ts';

/** Shows the login page until someone is signed in. */
export function AuthGate({ children }: { children: (userId: string) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    // Fires straight away with the saved session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <main><p className="empty">Loading…</p></main>;
  if (session === null) return <main><Login /></main>;
  return children(session.user.id);
}
