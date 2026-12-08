/**
 * Mocha's design tokens. The visual language follows lovable.dev's design system, measured from
 * the live site (see DESIGN.md for the extraction and the source value of each token): warm
 * off-white surfaces, near-black ink and pill buttons, hairline rings instead of borders, soft
 * layered shadows, and one signature glow (blue → pink → rose → orange) used sparingly.
 *
 * Lovable's typeface (Camera Plain) is commercial, so Inter Tight (display) and Inter (UI) stand
 * in: open grotesques with the same proportions. Brand, content and behaviour are Mocha's own.
 */

export const colors = {
  bg: '#FBFAF8', // page: --surface-raised oklch(0.9853 0.0029 84.56)
  surface: '#FFFFFF', // raised: cards, composer, inputs (--bg-secondary)
  well: '#F7F6F1', // recessed: feature cards, sidebar (--surface-well)
  ink: '#1B1B1B', // headings and text (oklch 0.2221)
  ink2: '#636363', // secondary text (--fg-tertiary)
  muted: '#9B9B9B', // placeholders, icons at rest (--fg-quaternary)
  faint: '#C9C9C9', // out-of-range text, disabled (--border-base)
  hairline: 'rgba(27, 27, 27, 0.08)', // dividers and rings (1px, ink at 8%)
  accent: '#171717', // primary action: near-black pill (--bg-inverse over the page)
  onAccent: '#FAFAFA', // text on the primary action (--fg-inverse)
  accentText: '#1B1B1B', // links and selected text: ink, carried by weight not colour
  accentSoft: '#EEEDEA', // selected / pressed fill (ink at 6% on the page)
  hover: 'rgba(0, 0, 0, 0.04)', // --glow-neutral-hover
  pressed: 'rgba(0, 0, 0, 0.08)', // --glow-neutral-pressed
  focus: '#1F55F1', // focus ring (--border-focus) and the one blue accent
  danger: '#E12429', // --bg-destructive
  backdrop: '#F7F6F1', // web surround of the phone-width column; the sidebar
} as const;

/** The signature glow, from the hero artwork's gradient stops. */
export const glow = {
  blue: '#417FFF',
  pink: '#FF85E5',
  rose: '#FE1766',
  orange: '#FF6E1D',
  /** Focus underglow of the prompt box: linear-gradient(90deg, …) on the live site. */
  line: 'linear-gradient(90deg, #5E89F2 0%, #FF66F4 50%, #FE7B02 100%)',
} as const;

/**
 * The glow as one layered background: a white bloom at the top, a blue band, a pink core, and
 * rose/orange at the base. Built from radial and linear gradients so it renders natively too.
 */
export const glowBackground = [
  // white bloom above the middle (the hero's bright "V")
  'radial-gradient(ellipse 46% 34% at 50% 30%, rgba(251, 250, 248, 0.95) 0%, rgba(251, 250, 248, 0.55) 50%, rgba(251, 250, 248, 0) 100%)',
  // pink core
  'radial-gradient(ellipse 60% 26% at 50% 64%, rgba(255, 133, 229, 0.9) 0%, rgba(255, 133, 229, 0) 100%)',
  // rose at the lower corners, orange along the base
  'radial-gradient(ellipse 50% 30% at 0% 88%, rgba(254, 23, 102, 0.75) 0%, rgba(254, 23, 102, 0) 100%)',
  'radial-gradient(ellipse 50% 30% at 100% 88%, rgba(254, 23, 102, 0.75) 0%, rgba(254, 23, 102, 0) 100%)',
  'radial-gradient(ellipse 80% 22% at 50% 104%, rgba(255, 110, 29, 0.9) 0%, rgba(255, 110, 29, 0) 100%)',
  // top fade into the page
  'linear-gradient(180deg, rgba(251, 250, 248, 1) 0%, rgba(251, 250, 248, 0.5) 16%, rgba(251, 250, 248, 0) 32%)',
  // base bands: blue → violet → pink → rose
  'linear-gradient(180deg, #DCE6FF 6%, #6E9BFF 30%, #417FFF 40%, #9A8CF4 52%, #F08BE4 64%, #F2689F 84%, #F0603F 100%)',
].join(', ');

export const fonts = {
  display: 'InterTight_600SemiBold', // headings (Lovable: 600, tight tracking)
  displayMedium: 'InterTight_500Medium', // quieter headings (Lovable's form titles: 480)
  displayItalic: 'Inter_400Regular', // quiet empty states (no italics in the reference)
  voice: 'Inter_400Regular', // Mocha's replies
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium', // labels, buttons (Lovable: 480)
  sansBold: 'Inter_600SemiBold',
} as const;

/** Type scale (Lovable's --text-*-lmk tokens). Letter spacing in px, from the em values. */
export const type = {
  display: { fontSize: 52, lineHeight: 52, letterSpacing: -2.08 }, // -0.04em
  headingXl: { fontSize: 44, lineHeight: 53, letterSpacing: -1.76 },
  headingLg: { fontSize: 36, lineHeight: 42, letterSpacing: -1.08 },
  displaySm: { fontSize: 32, lineHeight: 34, letterSpacing: -1.28 },
  headingMd: { fontSize: 30, lineHeight: 35, letterSpacing: -0.9 },
  headingSm: { fontSize: 24, lineHeight: 27, letterSpacing: -0.72 },
  title: { fontSize: 18, lineHeight: 22 },
  body: { fontSize: 16, lineHeight: 24 },
  ui: { fontSize: 16, lineHeight: 20 },
  uiSm: { fontSize: 14, lineHeight: 21 },
  caption: { fontSize: 13, lineHeight: 18 },
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Lovable's --radius-*-lmk tokens. */
export const radius = { sm: 14, md: 18, row: 16, lg: 26, composer: 28, pill: 999 } as const;

/** Layered shadows, as on the live site (box-shadow; rendered natively on the new architecture). */
export const shadow = {
  /** --shadow-surface-xxs: the half-pixel ring plus a 1px lift on cards. */
  surface: '0px 0px 0px 0.5px rgba(119, 119, 113, 0.28), 0px 1px 1px 0px rgba(0, 0, 0, 0.04)',
  /** Small floating surfaces (menus, the sign-in card). */
  floating: '0px 0px 0px 0.5px rgba(119, 119, 113, 0.28), 0px 4px 6px -2px rgba(0, 0, 0, 0.02), 0px 2px 3px -1px rgba(0, 0, 0, 0.03), 0px 12px 24px -8px rgba(0, 0, 0, 0.06)',
  /** The prompt box: ring-1 ring-black/8 + shadow-2xl. */
  composer: '0px 0px 0px 1px rgba(0, 0, 0, 0.08), 0px 25px 50px -12px rgba(0, 0, 0, 0.25)',
  /** The quieter in-app composer: the ring with a softer lift. */
  composerQuiet: '0px 0px 0px 1px rgba(0, 0, 0, 0.08), 0px 8px 24px -12px rgba(0, 0, 0, 0.18)',
  /** --shadow-button-inverse: inner highlights plus a two-step drop. */
  buttonInverse: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.24), inset 0px -1px 0px 0px rgba(255, 255, 255, 0.16), 0px 2px 2px -1px rgba(0, 0, 0, 0.12), 0px 4px 4px -2px rgba(0, 0, 0, 0.12)',
  /** Outlined (neutral) pill buttons and chips. */
  buttonNeutral: 'inset 0px 0px 0px 1px rgba(0, 0, 0, 0.12), 0px 1px 1px 0px rgba(0, 0, 0, 0.04)',
  /** --shadow-input-base with a 1px ring; the ring turns blue on focus. */
  input: 'inset 0px 2px 2px -1px rgba(0, 0, 0, 0.04), inset 0px 4px 4px -2px rgba(0, 0, 0, 0.02), inset 0px 0px 0px 1px rgba(0, 0, 0, 0.12)',
  inputFocus: 'inset 0px 2px 2px -1px rgba(0, 0, 0, 0.04), inset 0px 4px 4px -2px rgba(0, 0, 0, 0.02), inset 0px 0px 0px 1px #1F55F1',
  inputError: 'inset 0px 2px 2px -1px rgba(0, 0, 0, 0.04), inset 0px 4px 4px -2px rgba(0, 0, 0, 0.02), inset 0px 0px 0px 1px #E12429',
} as const;

export const gradient = {
  /** --gradient-button-inverse over the near-black fill. */
  buttonInverse: 'linear-gradient(180deg, #2A2A2A 0%, #050505 100%)',
  /** --gradient-button-neutral. */
  buttonNeutral: 'linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.04) 100%)',
  /** --gradient-input-fill. */
  input: 'linear-gradient(180deg, rgba(0, 0, 0, 0.02) 0%, rgba(0, 0, 0, 0) 100%)',
} as const;

/** Motion (Lovable's easing tokens), for Animated.timing via Easing.bezier. */
export const motion = {
  fast: 150, // colour and opacity
  base: 300, // fades
  slow: 500, // entrances
  decelerate: [0.2, 0, 0, 1] as const, // --ease-decelerate-lmk
  outQuint: [0.22, 1, 0.36, 1] as const, // --ease-out-quint-lmk
} as const;

/** Web windows at least this wide get the desktop layout: a sidebar, and screens at a reading width. */
export const layout = { wideMin: 860, sidebar: 248, chat: 760, tasks: 720, calendar: 1040 } as const;

/**
 * Category colours for calendar events: Lovable's semantic palette (accent, highlight,
 * positive, attention, special), shown only as small dots and bars.
 */
export const categoryColor: Record<string, string> = {
  vet: '#1F55F1',
  medication: '#DC207A',
  care: '#338500',
  foster: '#EF9E11',
  other: '#8E48FF',
};

export const categoryLabel: Record<string, string> = {
  vet: 'Vet',
  medication: 'Medication',
  care: 'Care',
  foster: 'Foster org',
  other: 'Other',
};
