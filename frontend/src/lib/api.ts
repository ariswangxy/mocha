import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getCalendars } from 'expo-localization';
import type {
  CalEvent,
  ChatResponse,
  FeedItem,
  Memory,
  Occurrence,
  Pet,
  Settings,
  Task,
} from './types';

const SERVER_KEY = 'mocha.serverUrl';

/**
 * Where the backend lives:
 * - EXPO_PUBLIC_API_URL, when set at build time (e.g. https://your-app.vercel.app/api).
 * - The deployed web app: /api on its own domain.
 * - Development only: the computer serving the JS bundle, port 8000 (local uvicorn).
 * It can also be overridden in Profile → Settings. Production builds never fall back to a
 * local address.
 */
export function defaultServerUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (Platform.OS === 'web' && !__DEV__) return '/api';
  if (__DEV__) {
    const host = Constants.expoConfig?.hostUri?.split(':')[0];
    return host ? `http://${host}:8000` : 'http://localhost:8000';
  }
  return '';
}

let baseUrl = defaultServerUrl();

export async function loadServerUrl() {
  const saved = await AsyncStorage.getItem(SERVER_KEY);
  if (saved) baseUrl = saved;
  return baseUrl;
}

export async function setServerUrl(url: string | null) {
  if (url && url.trim()) {
    baseUrl = url.trim().replace(/\/+$/, '');
    await AsyncStorage.setItem(SERVER_KEY, baseUrl);
  } else {
    baseUrl = defaultServerUrl();
    await AsyncStorage.removeItem(SERVER_KEY);
  }
  return baseUrl;
}

export const getServerUrl = () => baseUrl;

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Set by the auth provider: the bearer token, and what to do when the server rejects it. */
export function setAuth(token: string | null, unauthorized: (() => void) | null = onUnauthorized) {
  authToken = token;
  onUnauthorized = unauthorized;
}

export function deviceTimezone(): string {
  return getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown, timeoutMs = 30000): Promise<T> {
  if (!baseUrl) throw new ApiError("This build doesn't know where Mocha's server is. Set EXPO_PUBLIC_API_URL.", 0);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      __DEV__
        ? `Can't reach Mocha's server at ${baseUrl}. Is the backend running on the same Wi-Fi?`
        : "Can't reach Mocha's server. Check your connection and try again.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401 && authToken) onUnauthorized?.();
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(friendlyMessage(res.status, data?.detail), res.status);
  return data as T;
}

/**
 * What people see when a request fails. The server's 4xx messages are written for people
 * ("That username is taken."), so they pass through. Server-side failures (5xx) can carry
 * operator detail (a missing key, a database URL), so they never reach the screen.
 */
function friendlyMessage(status: number, detail: unknown): string {
  if (status >= 500) {
    if (__DEV__ && typeof detail === 'string') console.warn(`Mocha server ${status}: ${detail}`);
    return status === 503
      ? "Mocha can't answer right now. Try again in a minute."
      : 'Something went wrong on our side. Try again in a minute.';
  }
  if (typeof detail === 'string' && detail) return detail;
  if (Array.isArray(detail)) return "Some of that didn't look right. Check it and try again.";
  return 'Something went wrong. Try again.';
}

type AuthSession ={ token: string; username: string; demo: boolean };

const AGENT_TIMEOUT = 180000; // a turn can include several model calls

export const api = {
  health: () =>
    request<{ ok: boolean; model: string; database: string; signup: 'open' | 'invite' | 'closed'; demo: boolean }>('GET', '/health', undefined, 8000),

  signup: (username: string, password: string, invite_code?: string) =>
    request<AuthSession>('POST', '/auth/signup', { username, password, invite_code: invite_code || null }),
  login: (username: string, password: string) => request<AuthSession>('POST', '/auth/login', { username, password }),
  demo: () => request<AuthSession>('POST', '/auth/demo', { timezone: deviceTimezone() }, 30000),
  logout: () => request<void>('POST', '/auth/logout', undefined, 5000),

  getPet: () => request<Pet>('GET', '/pet'),
  updatePet: (patch: Partial<Pet>) => request<Pet>('PATCH', '/pet', patch),
  getSettings: () => request<Settings>('GET', '/settings'),
  updateSettings: (patch: Partial<Settings>) => request<Settings>('PATCH', '/settings', patch),

  listEvents: (start: string, end: string) => request<Occurrence[]>('GET', `/events?start=${start}&end=${end}`),
  getEvent: (id: number) => request<CalEvent>('GET', `/events/${id}`),
  createEvent: (e: Partial<CalEvent>) => request<CalEvent>('POST', '/events', e),
  updateEvent: (id: number, e: Partial<CalEvent>) => request<CalEvent>('PATCH', `/events/${id}`, e),
  deleteEvent: (id: number) => request<void>('DELETE', `/events/${id}`),

  listTasks: () => request<Task[]>('GET', '/tasks'),
  getTask: (id: number) => request<Task>('GET', `/tasks/${id}`),
  createTask: (t: Partial<Task>) => request<Task>('POST', '/tasks', t),
  updateTask: (id: number, t: Partial<Task>) => request<Task>('PATCH', `/tasks/${id}`, t),
  completeTask: (id: number) => request<Task>('POST', `/tasks/${id}/complete`),
  uncompleteTask: (id: number) => request<Task>('POST', `/tasks/${id}/uncomplete`),
  deleteTask: (id: number) => request<void>('DELETE', `/tasks/${id}`),

  listMemories: () => request<Memory[]>('GET', '/memories'),
  createMemory: (m: Pick<Memory, 'content' | 'category'>) => request<Memory>('POST', '/memories', m),
  updateMemory: (id: number, m: Partial<Pick<Memory, 'content' | 'category'>>) => request<Memory>('PATCH', `/memories/${id}`, m),
  deleteMemory: (id: number) => request<void>('DELETE', `/memories/${id}`),

  feed: (beforeId?: number) => request<FeedItem[]>('GET', `/chat/feed?limit=60${beforeId ? `&before_id=${beforeId}` : ''}`),
  send: (message: string) =>
    request<ChatResponse>('POST', '/chat', { message, timezone: deviceTimezone() }, AGENT_TIMEOUT),
  decide: (actionId: number, approve: boolean) =>
    request<ChatResponse>('POST', `/chat/actions/${actionId}`, { approve, timezone: deviceTimezone() }, AGENT_TIMEOUT),
  resetChat: () => request<void>('DELETE', '/chat'),
};
