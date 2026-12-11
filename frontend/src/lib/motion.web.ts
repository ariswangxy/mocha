import { motion } from '@/theme';

// react-dom ships no types here; this is the one function needed, to commit the change synchronously.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { flushSync } = require('react-dom') as { flushSync: (update: () => void) => void };

const curve = (c: readonly number[]) => `cubic-bezier(${c.join(', ')})`;

/*
 * Mocha's web motion: view transitions for changes of place (welcome to conversation, rows
 * reflowing, a dialog leaving), and the few keyframes that classes can't express. Every piece
 * falls back to an instant change: no API, reduced motion, or a hidden tab.
 */

const CSS = `
/* A transition draws snapshots over the page; clicks go through them to the live page, so
   nothing waits for an animation to finish. */
::view-transition { pointer-events: none; }
::view-transition-group(root) { animation-duration: 200ms; }
::view-transition-old(root), ::view-transition-new(root) {
  animation-duration: 200ms; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
/* Tabs stay mounted behind the active one, inert. Their named elements must not join a transition. */
[inert], [inert] * { view-transition-name: none !important; }
::view-transition-group(*) { animation-duration: 360ms; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
::view-transition-group(mocha), ::view-transition-group(composer) { animation-duration: 520ms; }
/* Mocha: the seated cat gives way to her small thinking head as she travels, one after the other
   rather than both at half strength, so she never doubles. */
::view-transition-old(mocha) { animation-duration: 120ms; animation-timing-function: cubic-bezier(0.4, 0, 1, 1); }
::view-transition-new(mocha) { animation-duration: 240ms; animation-delay: 110ms; animation-fill-mode: both; }
::view-transition-old(dialog) { animation: 150ms cubic-bezier(0.4, 0, 1, 1) both mocha-dialog-out; }
@keyframes mocha-dialog-out { to { opacity: 0; transform: translateY(4px) scale(0.97); } }

.mocha-ripple { animation: mocha-ripple 560ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes mocha-ripple { from { opacity: 0.45; transform: scale(1); } to { opacity: 0; transform: scale(2.4); } }

/* A page or sheet settling in: the arriving page only (the one leaving is already gone, so two
   pages never show at once), by opacity alone, so nothing on it moves. It restarts each time the
   page is shown again, because a hidden tab is display: none. */
.mocha-page { animation: mocha-page-in ${motion.page}ms ${curve(motion.outQuint)}; }
@keyframes mocha-page-in { from { opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
  .mocha-ripple { animation: none; opacity: 0; }
  .mocha-page { animation-duration: ${motion.reduced}ms; }
}
`;

if (typeof document !== 'undefined' && !document.getElementById('mocha-motion')) {
  const style = document.createElement('style');
  style.id = 'mocha-motion';
  style.textContent = CSS;
  document.head.appendChild(style);
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => { updateCallbackDone: Promise<void> } };

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Runs a state change as a view transition: named elements glide, the rest cross-fades.
 * The browser applies the change a frame later, so the promise resolves once it has run: await it
 * before work whose outcome must land after the change (a send that can fail at once).
 */
export function withViewTransition(update: () => void): Promise<void> {
  const doc = typeof document !== 'undefined' ? (document as ViewTransitionDocument) : null;
  if (!doc?.startViewTransition || doc.visibilityState !== 'visible' || reduced()) {
    update();
    return Promise.resolve();
  }
  return doc.startViewTransition(() => flushSync(update)).updateCallbackDone.catch(() => undefined);
}

/** A ref that names an element for view transitions. Names are unique on screen. */
export function transitionName(name: string) {
  return (node: unknown) => {
    const el = node as HTMLElement | null;
    if (el?.style) el.style.setProperty('view-transition-name', name);
  };
}
