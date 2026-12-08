/**
 * Mocha's design tokens: modern minimal with soft warm accents. A white workspace, a quiet
 * warm-grey rail, near-black text, and one muted cocoa accent for focus, marks and the brand.
 * Hierarchy comes from type weight, spacing and the odd surface, not from heavy boxes.
 * See DESIGN.md for the full system.
 *
 * Every text colour here clears 4.5:1 on white (and on the rail), except `faint`.
 */

export const colors = {
  bg: '#FFFFFF', // the workspace: every screen's ground
  surface: '#FFFFFF', // cards, the composer, inputs, sheets
  well: '#F0EEEB', // hover and selected surfaces
  ink: '#242424', // primary text, icons, the primary action (15.5:1)
  ink2: '#6B6661', // secondary text (5.7:1 on white, 5.3:1 on the rail)
  muted: '#7A746E', // placeholders, resting icons (4.6:1)
  faint: '#99928C', // days outside the month only (3.0:1)
  hairline: '#EDEAE6', // quiet dividers inside a group
  border: '#E5E2DE', // borders: fields, cards, the rail's edge
  accent: '#242424', // primary buttons: near-black
  onAccent: '#FFFFFF',
  accentText: '#242424',
  accentSoft: '#F0EEEB', // the person's own messages, selected fills
  brand: '#8B6D55', // muted cocoa: focus, the wordmark, today, small marks (4.7:1 on white)
  hover: '#F5F3F0',
  pressed: '#F0EEEB',
  focus: '#8B6D55', // focus rings: 2px cocoa
  danger: '#B3412E', // brick: destructive actions and failures only
  success: '#5E7D58', // sage: the check on something that landed
  magnet: '#C47A3D', // caramel: Mocha's suggestions, and only those
  magnetInk: '#95561F', // caramel text on white (5.4:1)
  mocha: '#5B4334', // Mocha the cat: dark cocoa coat
  mochaCream: '#FAF1E4', // her muzzle, bib, socks and eyes
  mochaRose: '#DE958B', // nose, inner ears, the blush when she's pleased
  rail: '#F8F7F5', // desktop navigation rail
  railRaised: '#F0EEEB', // hover and the selected item on the rail
  onRail: '#242424', // text on the rail
  onRail2: '#6B6661', // secondary text on the rail (5.3:1)
  backdrop: '#F8F7F5', // web surround of the phone-width column
  scrim: 'rgba(36, 36, 36, 0.28)', // behind a dialog
} as const;

export const fonts = {
  // Interface: Hanken Grotesk, a warm, open grotesque that stays legible small.
  sans: 'HankenGrotesk_400Regular',
  sansMedium: 'HankenGrotesk_500Medium',
  sansBold: 'HankenGrotesk_600SemiBold',
  display: 'HankenGrotesk_600SemiBold', // screen titles
  // Literata survives only on the sign-in page's tagline. Everything in the app is Hanken Grotesk.
  voice: 'Literata_400Regular',
  voiceBold: 'Literata_600SemiBold',
} as const;

/**
 * Type scale: size, line height and tracking (px). Pair each with a family from `fonts`
 * (`fontFamily: fonts.sans, ...type.body`) instead of setting sizes inline.
 * Weights: 600 for headings only, 500 for navigation, buttons and small labels, 400 for reading.
 */
export const type = {
  hero: { fontSize: 26, lineHeight: 32, letterSpacing: -0.4 }, // the chat welcome (Hanken 600)
  display: { fontSize: 24, lineHeight: 30, letterSpacing: -0.3 }, // sign-in title (Hanken 600)
  petName: { fontSize: 20, lineHeight: 26, letterSpacing: -0.2 }, // the cat's name in the profile header (Hanken 600)
  heading: { fontSize: 18, lineHeight: 24, letterSpacing: -0.2 }, // page titles; an editor's title field (Hanken 600)
  section: { fontSize: 14, lineHeight: 20 }, // section and card headings (Hanken 600)
  voice: { fontSize: 17, lineHeight: 26 }, // sign-in tagline only (Literata 400)
  message: { fontSize: 15, lineHeight: 24 }, // chat messages (Hanken 400)
  body: { fontSize: 15, lineHeight: 22 }, // general body and form fields (Hanken 400)
  bodySm: { fontSize: 14, lineHeight: 20 }, // compact body: rows, labels, the rail (Hanken 400/500)
  nav: { fontSize: 14, lineHeight: 20 }, // navigation (Hanken 500)
  button: { fontSize: 14, lineHeight: 20 }, // button and chip labels (Hanken 500)
  secondary: { fontSize: 13, lineHeight: 18 }, // secondary information (Hanken 400; 500 for small labels)
  caption: { fontSize: 12, lineHeight: 16 }, // captions and tiny labels (Hanken 400/500)
} as const;

/** Space between paragraphs of reading text. */
export const paragraphGap = 10;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Corners, restrained: fields 6, controls, buttons and cards 8, the composer and panels 12. Pills only for discs. */
export const radius = { field: 6, note: 8, sm: 8, md: 12, pill: 999 } as const;

export const shadow = {
  /** A raised card (a suggestion, the rescue note on phones): a soft, short drop. */
  note: '0px 1px 2px 0px rgba(36, 36, 36, 0.05), 0px 4px 12px -2px rgba(36, 36, 36, 0.07)',
  /** The composer: lifted off the page by a soft, layered drop. */
  composer: '0px 1px 2px 0px rgba(36, 36, 36, 0.04), 0px 8px 24px -12px rgba(36, 36, 36, 0.14)',
  /** The composer while you type: the same drop and a faint cocoa halo. */
  composerFocus: '0px 1px 2px 0px rgba(36, 36, 36, 0.04), 0px 8px 24px -12px rgba(36, 36, 36, 0.14), 0px 0px 0px 4px rgba(139, 109, 85, 0.10)',
  /** The brand tile: a faint top light and a short cocoa drop. */
  brand: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.22), 0px 1px 2px 0px rgba(139, 109, 85, 0.35)',
  /** The brand tile on the welcome, with a soft cocoa halo around it. */
  brandHalo: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.22), 0px 2px 6px -1px rgba(139, 109, 85, 0.35), 0px 0px 0px 6px rgba(139, 109, 85, 0.08)',
  /** A suggested prompt under the pointer: lifted a hair. */
  lift: '0px 2px 6px -2px rgba(36, 36, 36, 0.10)',
  /** The magnet: a domed disc with its own small drop. */
  magnet: 'inset 0px -3px 0px 0px rgba(0, 0, 0, 0.18), 0px 3px 6px 0px rgba(46, 33, 26, 0.3)',
  /** Primary pill: a faint top light and a short drop. */
  button: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.12), 0px 2px 4px -1px rgba(46, 33, 26, 0.3)',
  /** Secondary pill and chips: a cocoa ring. */
  buttonQuiet: 'inset 0px 0px 0px 1px rgba(46, 33, 26, 0.2)',
  input: 'inset 0px 0px 0px 1px rgba(46, 33, 26, 0.2)',
  inputFocus: 'inset 0px 0px 0px 1.5px #2E211A',
  inputError: 'inset 0px 0px 0px 1.5px #B3412E',
} as const;

export const motion = {
  fast: 150,
  base: 300,
  slow: 500,
  decelerate: [0.2, 0, 0, 1] as const,
  outQuint: [0.22, 1, 0.36, 1] as const,
} as const;

/**
 * Web windows at least this wide get the desktop layout: the navigation rail (`sidebar` wide) and a
 * white workspace where each screen centres its own column (`content` for reading, `calendar` wider).
 */
export const layout = { wideMin: 860, sidebar: 232, content: 720, calendar: 1120 } as const;

/** Category magnets: muted, distinct from each other and from Mocha's caramel. Dots only. */
export const categoryColor: Record<string, string> = {
  vet: '#3F6E8C', // slate
  medication: '#A14F6D', // plum
  care: '#5E7D58', // sage
  foster: '#6B5BA0', // violet
  other: '#8A7A6E', // taupe
};

export const categoryLabel: Record<string, string> = {
  vet: 'Vet',
  medication: 'Medication',
  care: 'Care',
  foster: 'Foster org',
  other: 'Other',
};

/**
 * The cat's coat as three colours, from the free-text coat field ("Brown tabby", "Black and
 * white"), for the avatar. Falls back to cocoa, caramel and cream.
 */
export function coatColors(coat: string | null | undefined): [string, string, string] {
  const c = (coat ?? '').toLowerCase();
  if (/tortie|tortoise/.test(c)) return ['#2A1E19', '#B5642E', '#4A3226'];
  if (/calico/.test(c)) return ['#FBF6EE', '#C9783A', '#2A1E19'];
  if (/orange|ginger|red|marmalade/.test(c)) return ['#C9783A', '#E3A469', '#A85A26'];
  if (/grey|gray|blue|silver/.test(c)) return ['#6F7378', '#A5A8AC', '#53575C'];
  if (/black and white|tuxedo/.test(c)) return ['#1F1B19', '#F7F3EC', '#1F1B19'];
  if (/white|cream/.test(c)) return ['#F7F1E6', '#E6D8C2', '#F7F1E6'];
  if (/black/.test(c)) return ['#1F1B19', '#3A322E', '#1F1B19'];
  if (/tabby|brown/.test(c)) return ['#A47450', '#EAD3B4', '#5A3B26'];
  return ['#5B3A24', '#C9935E', '#8A5A35'];
}

/**
 * The same tokens under the names React Native Reusables components use (`bg-primary`,
 * `text-muted-foreground`, `border-input`...). tailwind.config.js and src/lib/theme.ts both read
 * this, so a colour is only ever written once, above.
 */
export const semanticColors = {
  background: colors.bg,
  foreground: colors.ink,
  card: colors.surface,
  'card-foreground': colors.ink,
  popover: colors.surface,
  'popover-foreground': colors.ink,
  primary: colors.accent,
  'primary-foreground': colors.onAccent,
  secondary: colors.accentSoft,
  'secondary-foreground': colors.ink,
  muted: colors.well,
  'muted-foreground': colors.ink2,
  accent: colors.well,
  'accent-foreground': colors.ink,
  destructive: colors.danger,
  'destructive-foreground': colors.onAccent,
  border: colors.border,
  input: colors.border,
  ring: colors.focus,
} as const;

/** Mocha-only colours that have no shadcn name, as Tailwind colours (`text-ink-2`, `border-faint`). */
export const mochaColors = {
  surface: colors.surface,
  well: colors.well,
  ink: colors.ink,
  'ink-2': colors.ink2,
  placeholder: colors.muted,
  faint: colors.faint,
  hairline: colors.hairline,
  hover: colors.hover,
  pressed: colors.pressed,
  success: colors.success,
  magnet: colors.magnet,
  'magnet-ink': colors.magnetInk,
  brand: colors.brand,
  scrim: colors.scrim,
  rail: colors.rail,
  'rail-raised': colors.railRaised,
  'on-rail': colors.onRail,
  'on-rail-2': colors.onRail2,
} as const;

/**
 * `type` keys as Tailwind class names: `bodySm` is `text-body-sm`. The `secondary` role is
 * `text-meta`, because `text-secondary` is already the colour of that name (accent soft), and one
 * class can't be both a size and a colour.
 */
const TYPE_CLASS_ALIASES: Partial<Record<keyof typeof type, string>> = { secondary: 'meta' };
export const typeClassNames = (Object.keys(type) as (keyof typeof type)[]).map(
  (k) => TYPE_CLASS_ALIASES[k] ?? k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
);
