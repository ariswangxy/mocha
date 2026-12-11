import { api } from './api';
import { useAuth } from './auth';
import { useFetched, type Fetched } from './pet';
import { useData } from './store';
import type { Settings } from './types';

/** Where Help & feedback goes: the project's public issue tracker, opened in a new tab. */
export const HELP_URL = 'https://github.com/ariswangxy/mocha/issues/new';

/** You, as the sidebar's account control, the menu and the account page show you. */
export interface Account {
  /** What to call you: your name, or your username when you haven't given one. Null while loading. */
  name: string | null;
  /** The letter in your avatar. Null while loading. */
  initial: string | null;
  /** The quiet line under your name: "Demo account", or who you're signed in as. */
  detail: string;
  username: string;
  demo: boolean;
  settings: Fetched<Settings>;
}

/**
 * The signed-in account and its settings: one fetch shared by the sidebar, the menu and the
 * account page (refetched when `settings` is bumped), so all three show the same name. While the
 * first fetch is out the name is null (show a placeholder of the same size, never the username
 * first and then your name); if it fails, the username stands in.
 */
export function useAccount(): Account {
  const { state } = useAuth();
  const { versions } = useData();
  const settings = useFetched('settings', api.getSettings, versions.settings);
  const username = state.status === 'signedIn' ? state.username : '';
  const demo = state.status === 'signedIn' && state.demo;
  const given = settings.data?.caregiver_name.trim() ?? '';
  const name = given || (settings.data || !settings.loading ? (demo ? 'Demo' : username) : null);
  return {
    name,
    initial: name ? name.charAt(0).toLocaleUpperCase() : null,
    detail: demo ? 'Demo account' : `Signed in as ${username}`,
    username,
    demo,
    settings,
  };
}
