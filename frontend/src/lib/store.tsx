import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type { DataKind } from './types';

/**
 * A tiny "something changed" signal. When the agent (or a screen) modifies data,
 * it bumps that kind; screens that show it refetch. No cache library needed.
 */
type Kind = DataKind | 'chat' | 'settings'; // client-only: the conversation was reset; your account changed
type Versions = Record<Kind, number>;

/**
 * The last value each shared fetch returned (see useFetched in pet.ts), so a screen that mounts
 * later starts from what the rest of the app already knows instead of an empty first frame. It
 * lives with the provider, which is keyed by account, so one account never sees another's data.
 */
type Cache = Map<string, unknown>;

const Ctx = createContext<{ versions: Versions; bump: (kinds: Kind[]) => void; cache: Cache } | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [versions, setVersions] = useState<Versions>({ events: 0, tasks: 0, memories: 0, pet: 0, chat: 0, settings: 0 });
  const bump = useCallback((kinds: Kind[]) => {
    if (!kinds.length) return;
    setVersions((v) => {
      const next = { ...v };
      for (const k of kinds) next[k] += 1;
      return next;
    });
  }, []);
  const [cache] = useState<Cache>(() => new Map());
  const value = useMemo(() => ({ versions, bump, cache }), [versions, bump, cache]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData outside DataProvider');
  return ctx;
}
