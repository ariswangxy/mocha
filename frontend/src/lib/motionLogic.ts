/*
 * The decisions behind Mocha's list motion, kept free of React and React Native so they can be
 * tested on their own (motionLogic.test.ts, `npm test`).
 */

/** Has a list changed in a way someone would see: an item added, removed, moved or edited? */
export function listChanged<T>(before: readonly T[], after: readonly T[], key: (item: T) => string): boolean {
  if (before.length !== after.length) return true;
  for (let i = 0; i < before.length; i++) if (key(before[i]) !== key(after[i])) return true;
  return false;
}

/**
 * Which items are new since the ids already seen. The first list a view shows is history, not
 * news: with nothing seen yet (`seen` null), nothing is new.
 */
export function freshIds<T extends { id: number }>(seen: ReadonlySet<number> | null, items: readonly T[]): Set<number> {
  if (!seen) return new Set();
  return new Set(items.filter((i) => !seen.has(i.id)).map((i) => i.id));
}

/** Which way a month change goes: -1 back, 1 forward, 0 the same month. */
export function travel(from: Date, to: Date): -1 | 0 | 1 {
  const a = from.getFullYear() * 12 + from.getMonth();
  const b = to.getFullYear() * 12 + to.getMonth();
  return a === b ? 0 : b > a ? 1 : -1;
}
