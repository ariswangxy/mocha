import * as SecureStore from 'expo-secure-store';

/** The sign-in token lives in the iOS Keychain / Android Keystore. */
const KEY = 'mocha.session';

export type Saved = { token: string; username: string; demo?: boolean };

export async function loadSession(): Promise<Saved | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  try {
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

export async function saveSession(s: Saved | null): Promise<void> {
  if (s) await SecureStore.setItemAsync(KEY, JSON.stringify(s));
  else await SecureStore.deleteItemAsync(KEY);
}
