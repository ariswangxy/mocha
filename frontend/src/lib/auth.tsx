import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuth } from './api';
import { clearNotifications } from './notifications';
import { loadSession, saveSession } from './token';

type State = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; username: string; demo: boolean };

type Auth = {
  state: State;
  signIn: (mode: 'login' | 'signup', username: string, password: string, inviteCode?: string) => Promise<void>;
  startDemo: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Auth | null>(null);

/** Who is signed in. The token is kept on the device and sent with every request. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const forget = useCallback(async () => {
    setAuth(null);
    await saveSession(null).catch(() => {});
    await clearNotifications().catch(() => {});
    setState({ status: 'signedOut' });
  }, []);

  useEffect(() => {
    loadSession().then((saved) => {
      if (saved) {
        setAuth(saved.token, () => void forget());
        setState({ status: 'signedIn', username: saved.username, demo: !!saved.demo });
      } else {
        setState({ status: 'signedOut' });
      }
    });
  }, [forget]);

  const begin = useCallback(
    async (res: { token: string; username: string; demo: boolean }) => {
      await saveSession({ token: res.token, username: res.username, demo: res.demo });
      setAuth(res.token, () => void forget());
      setState({ status: 'signedIn', username: res.username, demo: res.demo });
    },
    [forget],
  );

  const signIn = useCallback<Auth['signIn']>(
    async (mode, username, password, inviteCode) =>
      begin(mode === 'signup' ? await api.signup(username, password, inviteCode) : await api.login(username, password)),
    [begin],
  );

  const startDemo = useCallback(async () => begin(await api.demo()), [begin]);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => {});
    await forget();
  }, [forget]);

  const value = useMemo(() => ({ state, signIn, startDemo, signOut }), [state, signIn, startDemo, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
