import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { differenceInCalendarDays } from 'date-fns';
import { api } from './api';
import { appearanceForPet, type CatAppearance } from './catAppearance';
import { fromYmd } from './dates';
import { useData } from './store';
import { STAGES, type Memory, type Pet } from './types';

/** A fetched value with its loading and error state, refetched when `version` changes. */
export interface Fetched<T> {
  data: T | null; // null until the first successful load
  loading: boolean; // true until the first attempt settles
  error: string | null; // the latest attempt failed
  retry: () => void;
  /** Replace the value with one already in hand (a save's result), here and for later readers. */
  set: (value: T) => void;
}

/**
 * A fetch shared by every screen that asks for the same `key`. A new reader starts from the
 * app's last known value (the provider's cache), so its first frame already shows it; the
 * refetch only refreshes it. Loading is true only when nothing is known yet.
 */
export function useFetched<T>(key: string, fetcher: () => Promise<T>, version: number): Fetched<T> {
  const { cache } = useData();
  const [data, setData] = useState<T | null>(() => (cache.get(key) as T | undefined) ?? null);
  const [error, setError] = useState<string | null>(null);
  const [settled, setSettled] = useState(() => cache.has(key));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    fetcher()
      .then((d) => { cache.set(key, d); if (live) { setData(d); setError(null); } })
      .catch((e) => { if (live) setError((e as Error).message); })
      .finally(() => { if (live) setSettled(true); });
    return () => { live = false; };
  }, [version, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (value: T) => {
    cache.set(key, value);
    setData(value);
  };
  return { data, loading: !settled, error, retry: () => setAttempt((n) => n + 1), set };
}

/** The foster cat as every screen sees her: one record, so the rail, titles and avatars agree. */
export interface PetState extends Fetched<Pet> {
  /** Put a record the server just returned (a save) in place now, before the refetch lands. */
  set: (pet: Pet) => void;
}

const PetCtx = createContext<PetState | null>(null);

/**
 * Holds her record for the signed-in account (it sits inside DataProvider, which is keyed by the
 * account, so it starts empty for each one). Fetched once at sign-in and again whenever `pet` is
 * bumped; a refetch keeps the record it has, so nothing that shows her name ever falls back to a
 * placeholder once it has loaded. A screen that mounts later reads it in its first render.
 */
export function PetProvider({ children }: { children: ReactNode }) {
  const { versions } = useData();
  const [state, setState] = useState<{ data: Pet | null; error: string | null; settled: boolean }>({ data: null, error: null, settled: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .getPet()
      .then((data) => { if (live) setState({ data, error: null, settled: true }); })
      .catch((e) => { if (live) setState((s) => ({ ...s, error: (e as Error).message, settled: true })); });
    return () => { live = false; };
  }, [versions.pet, attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const set = useCallback((data: Pet) => setState({ data, error: null, settled: true }), []);
  const value = useMemo(
    () => ({ data: state.data, loading: !state.settled, error: state.error, retry, set }),
    [state, retry, set],
  );
  return createElement(PetCtx.Provider, { value }, children);
}

/** The foster cat, with loading and error state. The same record everywhere (see PetProvider). */
export function usePetState(): PetState {
  const ctx = useContext(PetCtx);
  if (!ctx) throw new Error('usePetState outside PetProvider');
  return ctx;
}

/**
 * What to call her where a title or label needs a name: her name once it is known; "Your foster
 * cat" only once her record has loaded without one; null while it is still loading (show a
 * placeholder of the same size, never a different word); "Profile" when it couldn't load.
 */
export function petTitle({ data, loading }: Pick<Fetched<Pet>, 'data' | 'loading'>): string | null {
  const name = data?.name?.trim();
  if (name) return name;
  if (data) return 'Your foster cat';
  return loading ? null : 'Profile';
}

/**
 * What she looks like, from her coat field: the same look for the chat character, her avatar and
 * her profile, repainted the moment her record changes. The plain fallback while there's none.
 */
export function usePetAppearance(): CatAppearance {
  const coat = usePetState().data?.coat;
  return useMemo(() => appearanceForPet({ coat: coat ?? '' }), [coat]);
}

/** What Mocha remembers, with loading and error state. */
export function useMemoriesState(): Fetched<Memory[]> {
  const { versions } = useData();
  return useFetched('memories', api.listMemories, versions.memories);
}

/** The foster cat, refetched whenever the agent or Profile changes her. Null until loaded. */
export function usePet(): Pet | null {
  return usePetState().data;
}

/** What Mocha remembers, refetched when memories change. Null until loaded. */
export function useMemories(): Memory[] | null {
  return useMemoriesState().data;
}

/** "Day 4 together", "Arrives tomorrow" or "Arrives in 3 days"; empty without an arrival date. */
export function petDays(pet: Pick<Pet, 'arrival_date'>): string {
  if (!pet.arrival_date) return '';
  const n = differenceInCalendarDays(new Date(), fromYmd(pet.arrival_date));
  if (n >= 0) return `Day ${n + 1} together`;
  return n === -1 ? 'Arrives tomorrow' : `Arrives in ${-n} days`;
}

/** "Settling in · Day 4 together", or the tagline before there is a cat. */
export function petSubtitle(pet: Pet | null): string {
  if (!pet || (!pet.name && pet.foster_stage === 'unknown')) return 'Your first foster. You’re not alone.';
  const stage = STAGES.find((s) => s.value === pet.foster_stage)?.label;
  return [stage, petDays(pet)].filter(Boolean).join(' · ') || 'Your foster companion';
}

