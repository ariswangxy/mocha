import { DefaultTheme, type Theme } from 'expo-router/react-navigation';
import { semanticColors } from '@/theme';

/**
 * React Native Reusables' theme file, for code that needs a colour in JavaScript rather than a
 * class name. It is `semanticColors` from src/theme.ts, the same object tailwind.config.js reads,
 * so Mocha's tokens stay the single source of truth. Mocha is light only, so `dark` repeats `light`.
 */
export const THEME = { light: semanticColors, dark: semanticColors };

const navColors = {
  background: semanticColors.background,
  border: semanticColors.border,
  card: semanticColors.card,
  notification: semanticColors.destructive,
  primary: semanticColors.primary,
  text: semanticColors.foreground,
};

export const NAV_THEME: Record<'light' | 'dark', Theme> = {
  light: { ...DefaultTheme, colors: navColors },
  dark: { ...DefaultTheme, colors: navColors },
};
