/**
 * Mocha's design tokens: "Sunbeam". Warm white with one butter-yellow accent, used sparingly;
 * the other bright colors only appear as small category dots. Bright fills carry dark ink
 * on top for legibility. Type: Fraunces for titles, Nunito for Mocha's voice and the UI.
 */

export const colors = {
  bg: '#FFFBEF', // warm white
  surface: '#FFFFFF',
  ink: '#1F2430',
  ink2: '#5D6270', // secondary text; passes contrast at small sizes
  muted: '#A3A6AE', // icons, placeholders, unchecked rings only (too faint for text)
  hairline: '#F1EAD6',
  accent: '#FFC531', // butter yellow
  onAccent: '#1F2430', // text on accent: white fails contrast on yellow
  accentText: '#8A5A00', // accent when used as text or links
  accentSoft: '#FFF0C2',
  danger: '#D93A30',
  backdrop: '#F6EFD9', // web on a wide screen: the warm surround of the phone-width column
} as const;

export const fonts = {
  display: 'Fraunces_600SemiBold', // titles
  displayItalic: 'Fraunces_400Regular_Italic', // quiet empty states
  voice: 'Nunito_400Regular', // Mocha's replies
  sans: 'Nunito_400Regular',
  sansMedium: 'Nunito_600SemiBold',
  sansBold: 'Nunito_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Web windows at least this wide get the desktop layout: a sidebar, and screens at a reading width. */
export const layout = { wideMin: 860, sidebar: 248, chat: 760, tasks: 720, calendar: 1040 } as const;

export const radius = { sm: 12, md: 22, lg: 24, pill: 999 } as const;

/** Category colors for calendar events: bright, toy-like, shown only as small dots and bars. */
export const categoryColor: Record<string, string> = {
  vet: '#4AA8FF',
  medication: '#FF6F91',
  care: '#3CC48A',
  foster: '#FF9142',
  other: '#9B8CFF',
};

export const categoryLabel: Record<string, string> = {
  vet: 'Vet',
  medication: 'Medication',
  care: 'Care',
  foster: 'Foster org',
  other: 'Other',
};
