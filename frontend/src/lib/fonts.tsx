import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useFonts, type FontSource } from 'expo-font';

/**
 * True once these fonts have loaded, failed to load, or taken longer than `budget` ms. A failure
 * or a slow connection never leaves a screen blank: past the budget it shows in its fallback
 * faces and the real ones swap in when they land.
 */
export function useFontsReady(fonts: Record<string, FontSource>, budget: number): boolean {
  const [loaded, error] = useFonts(fonts);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), budget);
    return () => clearTimeout(t);
  }, [budget]);
  useEffect(() => {
    if (error) console.warn('A font failed to load; showing the fallback face.', error);
  }, [error]);
  return loaded || !!error || late;
}

/**
 * Holds a screen on its plain ground until the fonts it uses are ready (see useFontsReady), so it
 * first appears in its own faces and nothing reflows when they arrive. Each screen loads only
 * its own fonts: the public landing page never waits for, or downloads, the app's.
 */
export function FontGate({ fonts, budget = 2500, ground, children }: { fonts: Record<string, FontSource>; budget?: number; ground: string; children: ReactNode }) {
  const ready = useFontsReady(fonts, budget);
  return ready ? <>{children}</> : <View style={{ flex: 1, backgroundColor: ground }} />;
}
