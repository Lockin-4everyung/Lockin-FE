import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { normalizeUser } from '@/features/users/normalizeUser';
import { clearPendingInvite, getPendingInvite, savePendingInvite } from '@/shared/storage/pendingInvite';
import { getSession, onSessionCleared, saveSession, updateSessionUser, type Session } from '@/shared/storage/session';

type AuthState = {
  session: Session | null | undefined;
  onboarding: boolean;
  pendingInvite: string | null;
  resetKey: number;
  startOnboarding: (session: Session) => Promise<void>;
  updateUser: (user: Session['user']) => Promise<void>;
  finishOnboarding: () => void;
  rememberInvite: (token: string) => Promise<void>;
  consumeInvite: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>();
  const [onboarding, setOnboarding] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = onSessionCleared(({ pendingInvite }) => {
      queryClient.clear();
      setSession(null);
      setOnboarding(false);
      setPendingInvite(pendingInvite ?? null);
      setResetKey(key => key + 1);
    });
    void Promise.all([
      getSession().catch(() => null),
      getPendingInvite().catch(() => null),
    ]).then(([stored, pending]) => {
      if (!mounted) return;
      setOnboarding(!!stored && (!normalizeUser(stored.user).displayName || !!pending));
      setPendingInvite(pending);
      setSession(stored);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [queryClient]);

  async function startOnboarding(value: Session) {
    await saveSession(value);
    setOnboarding(true);
    setSession(value);
  }

  async function updateUser(user: Session['user']) {
    const updated = await updateSessionUser(user);
    if (updated) setSession(updated);
  }

  const rememberInvite = useCallback(async (token: string) => {
    setPendingInvite(token);
    await savePendingInvite(token);
  }, []);

  const consumeInvite = useCallback(async () => {
    setPendingInvite(null);
    await clearPendingInvite();
  }, []);

  const finishOnboarding = useCallback(() => setOnboarding(false), []);

  return (
    <AuthContext.Provider value={{
      session, onboarding, pendingInvite, resetKey, startOnboarding, updateUser,
      finishOnboarding, rememberInvite, consumeInvite,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider is required');
  return auth;
}
