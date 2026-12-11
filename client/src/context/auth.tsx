import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '../model';
import { expiredEvent, sessionKey } from '../services/api';

const AuthContext = createContext<{
  session: Session | null;
  signIn: (session: Session) => void;
  signOut: () => void;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
      if (
        typeof stored?.token === 'string' &&
        typeof stored.user?.name === 'string'
      )
        return stored;
    } catch {
      // Ignore invalid cached sessions.
    }
    sessionStorage.removeItem(sessionKey);
    return null;
  });

  function signOut() {
    sessionStorage.removeItem(sessionKey);
    setSession(null);
  }

  function signIn(next: Session) {
    sessionStorage.setItem(sessionKey, JSON.stringify(next));
    setSession(next);
  }

  useEffect(() => {
    window.addEventListener(expiredEvent, signOut);
    return () => window.removeEventListener(expiredEvent, signOut);
  }, []);

  return (
    <AuthContext.Provider value={{ session, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

// This hook and its provider share the same private context.
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('Missing authentication provider');
  return auth;
}
