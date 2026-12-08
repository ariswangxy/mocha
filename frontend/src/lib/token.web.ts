/** Web build: browsers have no keychain, so the sign-in token lives in localStorage. */
const KEY = 'mocha.session';

export type Saved = { token: string; username: string; demo?: boolean };

export async function loadSession(): Promise<Saved | null> {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

export async function saveSession(s: Saved | null): Promise<void> {
  if (s) globalThis.localStorage?.setItem(KEY, JSON.stringify(s));
  else globalThis.localStorage?.removeItem(KEY);
}
