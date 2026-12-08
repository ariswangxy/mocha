import { useEffect, useState } from 'react';
import { differenceInCalendarDays } from 'date-fns';
import { api } from './api';
import { fromYmd } from './dates';
import { useData } from './store';
import { STAGES, type Memory, type Pet } from './types';

/** A fetched value with its loading and error state, refetched when `version` changes. */
export interface Fetched<T> {
  data: T | null; // null until the first successful load
  loading: boolean; // true until the first attempt settles
  error: string | null; // the latest attempt failed
  retry: () => void;
}

function useFetched<T>(fetcher: () => Promise<T>, version: number): Fetched<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    fetcher()
      .then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e) => { if (live) setError((e as Error).message); })
      .finally(() => { if (live) setSettled(true); });
    return () => { live = false; };
  }, [version, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, loading: !settled, error, retry: () => setAttempt((n) => n + 1) };
}

/** The foster cat, with loading and error state. */
export function usePetState(): Fetched<Pet> {
  const { versions } = useData();
  return useFetched(api.getPet, versions.pet);
}

/** What Mocha remembers, with loading and error state. */
export function useMemoriesState(): Fetched<Memory[]> {
  const { versions } = useData();
  return useFetched(api.listMemories, versions.memories);
}

/** The foster cat, refetched whenever the agent or Profile changes her. Null until loaded. */
export function usePet(): Pet | null {
  return usePetState().data;
}

/** What Mocha remembers, refetched when memories change. Null until loaded. */
export function useMemories(): Memory[] | null {
  return useMemoriesState().data;
}

/** "Settling in · Day 4 together", or the tagline before there is a cat. */
export function petSubtitle(pet: Pet | null): string {
  if (!pet || (!pet.name && pet.foster_stage === 'unknown')) return 'Your first foster. You’re not alone.';
  const stage = STAGES.find((s) => s.value === pet.foster_stage)?.label;
  let day = '';
  if (pet.arrival_date) {
    const n = differenceInCalendarDays(new Date(), fromYmd(pet.arrival_date));
    if (n >= 0) day = `Day ${n + 1} together`;
    else if (n === -1) day = 'Arrives tomorrow';
    else day = `Arrives in ${-n} days`;
  }
  return [stage, day].filter(Boolean).join(' · ') || 'Your foster companion';
}

