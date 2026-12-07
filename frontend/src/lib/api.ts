import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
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
 * Where the backend lives. In development the phone loads the JS bundle from your
 * computer, so the same host (port 8000) is the natural default. Override with
 * EXPO_PUBLIC_API_URL or in Profile → Settings.
 */
export function defaultServerUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:8000` : 'http://localhost:8000';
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

export function deviceTimezone(): string {
  return getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown, timeoutMs = 30000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(`Can't reach Mocha's server at ${baseUrl}. Is the backend running on the same Wi-Fi?`, 0);
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.detail;
    const msg = typeof detail === 'string' ? detail : Array.isArray(detail) ? detail.map((d: any) => d.msg).join('; ') : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

const AGENT_TIMEOUT = 180000; // a turn can include several model calls

export const api = {
  health: () => request<{ ok: boolean; model: string }>('GET', '/health', undefined, 5000),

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
