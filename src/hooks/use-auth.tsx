import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/integrations/supabase/config";

type AuthState = { user: User | null; loading: boolean };
const AuthContext = createContext<AuthState>({ user: null, loading: true });

/** One session listener for the whole app. Signed out when accounts are not configured. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const apply = (next: User | null) => {
      // Token refreshes send a new object for the same person; keep the old one.
      setUser((current) => (current?.id === next?.id ? current : next));
      setLoading(false);
    };
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      apply(session?.user ?? null),
    );
    supabase.auth
      .getSession()
      .then((result) => apply(result.data.session?.user ?? null))
      .catch(() => apply(null));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(() => ({ user, loading }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
