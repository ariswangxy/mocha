/**
 * Mocha's design tokens: bright, clean white with cheerful "pet" accents used sparingly.
 * One main accent (ginger-cat orange); the rest of the palette only appears as small
 * category dots and bars. Bright fills carry dark ink on top for legibility.
 */

export const colors = {
  bg: '#FFFCF8', // bright warm white
  surface: '#FFFFFF', // cards, inputs, sheets
  ink: '#2A2420', // primary text (warm near-black)
  ink2: '#6E655D', // secondary text
  muted: '#A89F95', // tertiary text, placeholders
  hairline: '#F0E8DE', // dividers
  accent: '#FF8A3D', // ginger orange: buttons, checks, dots, switches
  onAccent: '#2A2420', // text/icons on accent fills (6.5:1)
  accentText: '#C2540A', // orange for text links and selected labels (4.6:1 on white)
  accentSoft: '#FFEBDC', // peach tint: your chat bubbles, selected day, selected chips
  danger: '#D63B40', // delete, overdue, errors
} as const;

export const fonts = {
  serif: 'Newsreader_400Regular',
  serifItalic: 'Newsreader_400Regular_Italic',
  serifMedium: 'Newsreader_500Medium',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

/** Category colors for calendar events: bright, toy-like, shown only as small dots and bars. */
export const categoryColor: Record<string, string> = {
  vet: '#3B9EFF', // sky blue
  medication: '#FF5C7A', // coral pink
  care: '#2FBF71', // leaf green
  foster: '#FFC233', // sunny yellow
  other: '#A78BFA', // lavender
};

export const categoryLabel: Record<string, string> = {
  vet: 'Vet',
  medication: 'Medication',
  care: 'Care',
  foster: 'Foster org',
  other: 'Other',
};
