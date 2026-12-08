import { useEffect, useState } from 'react';
import { differenceInCalendarDays } from 'date-fns';
import { api } from './api';
import { fromYmd } from './dates';
import { useData } from './store';
import { STAGES, type Memory, type Pet } from './types';

/** The foster cat, refetched whenever the agent or Profile changes her. Null until loaded. */
export function usePet(): Pet | null {
  const { versions } = useData();
  const [pet, setPet] = useState<Pet | null>(null);
  useEffect(() => {
    api.getPet().then(setPet).catch(() => {});
  }, [versions.pet]);
  return pet;
}

/** What Mocha remembers, refetched when memories change. Null until loaded. */
export function useMemories(): Memory[] | null {
  const { versions } = useData();
  const [memories, setMemories] = useState<Memory[] | null>(null);
  useEffect(() => {
    api.listMemories().then(setMemories).catch(() => {});
  }, [versions.memories]);
  return memories;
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
