import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type { DataKind } from './types';

/**
 * A tiny "something changed" signal. When the agent (or a screen) modifies data,
 * it bumps that kind; screens that show it refetch. No cache library needed.
 */
type Kind = DataKind | 'chat'; // 'chat' is client-only: the conversation was reset
type Versions = Record<Kind, number>;

const Ctx = createContext<{ versions: Versions; bump: (kinds: Kind[]) => void } | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [versions, setVersions] = useState<Versions>({ events: 0, tasks: 0, memories: 0, pet: 0, chat: 0 });
  const bump = useCallback((kinds: Kind[]) => {
    if (!kinds.length) return;
    setVersions((v) => {
      const next = { ...v };
      for (const k of kinds) next[k] += 1;
      return next;
    });
  }, []);
  const value = useMemo(() => ({ versions, bump }), [versions, bump]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData outside DataProvider');
  return ctx;
}
