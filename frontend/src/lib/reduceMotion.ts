import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, LayoutAnimation, Platform } from 'react-native';
import { motion } from '@/theme';

/*
 * The system's reduced-motion setting, read once and shared. One listener for the whole app
 * (not one per animated view), and on the web the first render already knows the answer, so an
 * entrance never starts moving before it learns it shouldn't.
 */

const query = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduced = query?.matches ?? false;
const listeners = new Set<() => void>();
let started = false;

function set(next: boolean) {
  if (next === reduced) return;
  reduced = next;
  listeners.forEach((l) => l());
}

function start() {
  if (started) return;
  started = true;
  if (query) {
    query.addEventListener?.('change', (e) => set(e.matches));
    return;
  }
  AccessibilityInfo.isReduceMotionEnabled().then(set, () => undefined);
  // App-lifetime: one subscription, never more, so it is never removed.
  AccessibilityInfo.addEventListener('reduceMotionChanged', set);
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => reduced;

/** True when the system asks for reduced motion. Updates live when the setting changes. */
export function useReduceMotion() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The current setting, outside render (event handlers). */
export function reduceMotion() {
  start();
  return reduced;
}

/**
 * Native: the next layout change (rows closing up, a list reordering) glides instead of jumping.
 * Skipped under reduced motion. The web uses view transitions for this (lib/motion.web.ts).
 */
export function animateLayout() {
  if (Platform.OS === 'web' || reduceMotion()) return;
  LayoutAnimation.configureNext(LayoutAnimation.create(motion.state, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
}
