import { clsx, type ClassValue } from 'clsx';
import { Platform } from 'react-native';
import { extendTailwindMerge } from 'tailwind-merge';
import { typeClassNames } from '@/theme';

/**
 * tailwind-merge has to know Mocha's own type names (tailwind.config.js builds them from `type` in
 * src/theme.ts, and so does this); otherwise it reads `text-message` as a colour and drops
 * `text-foreground` beside it.
 *
 * Mocha picks a weight by font family (`font-semibold` is HankenGrotesk_600SemiBold), so weight and
 * family classes set the same property. Making them conflict means the later one wins, as written:
 * `cn('font-sans', 'font-semibold')` is semibold Hanken and `cn('font-medium', 'font-voice')` is
 * Literata, rather than whichever happens to come last in the stylesheet.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: typeClassNames }],
      'font-family': [{ font: ['sans', 'voice', 'voice-semibold'] }],
    },
    conflictingClassGroups: {
      'font-family': ['font-weight'],
      'font-weight': ['font-family'],
    },
  },
});

/** Joins class names and lets later Tailwind classes win over earlier ones (React Native Reusables' helper). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * The one keyboard focus treatment: a 2px cocoa outline, 2px outside the control, on web only (as
 * `focusRing()` in components/Form.tsx draws for the hand-built screens). Native has no
 * keyboard-focus styling to match.
 */
export const focusRing = Platform.select({
  web: 'outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  default: '',
});

/** Fields mark focus on their own edge instead: the border turns cocoa, with a 1px inner ring. */
export const fieldFocusRing = Platform.select({
  web: 'outline-none focus:border-ring focus:ring-1 focus:ring-inset focus:ring-ring',
  default: '',
});
