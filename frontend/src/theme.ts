/**
 * Mocha's design tokens: "the fridge door" of a foster home. A cream door with white paper
 * notes and cocoa ink; an oatmeal rail on desktop; one caramel magnet that belongs to
 * Mocha's suggestions and nothing else. Hierarchy comes from type and hairlines, not boxes:
 * only notes and the composer are raised paper. See DESIGN.md for the full system.
 *
 * Every text colour here clears 4.5:1 on both the cream ground and white paper.
 */

export const colors = {
  bg: '#FAF6F0', // the cream door: every screen's ground
  surface: '#FFFDF9', // paper: notes, the composer, inputs, sheets' raised parts
  well: '#F3ECE2', // a step below the ground: hover fills, the web surround
  ink: '#2E211A', // cocoa ink: text, icons, the primary action (14.5:1 on bg)
  ink2: '#6B5749', // secondary text (6.3:1)
  muted: '#7A6658', // placeholders, resting icons (5.0:1)
  faint: '#9C8A7C', // de-emphasised but still tappable: days outside the month (3.1:1)
  hairline: 'rgba(46, 33, 26, 0.12)', // dividers and rings
  border: 'rgba(46, 33, 26, 0.16)', // 1px borders on fields such as the composer
  accent: '#2E211A', // primary buttons: a cocoa pill
  onAccent: '#FAF6F0',
  accentText: '#2E211A',
  accentSoft: '#EFE3D4', // the person's own messages, selected fills
  hover: 'rgba(46, 33, 26, 0.05)',
  pressed: 'rgba(46, 33, 26, 0.09)',
  focus: '#2E211A', // focus rings are cocoa, 2px, never the magnet colour
  danger: '#B3412E', // brick: destructive actions and failures only
  success: '#5E7D58', // sage: the check on something that landed
  magnet: '#C47A3D', // caramel: Mocha's suggestions, and only those
  magnetInk: '#95561F', // caramel text on cream or paper (5.4:1)
  rail: '#F1ECE5', // desktop sidebar: oatmeal
  railRaised: 'rgba(46, 33, 26, 0.07)', // hover and the selected item on the rail
  onRail: '#2E211A', // text on the rail (13.3:1)
  onRail2: '#6B5749', // secondary text on the rail (5.8:1)
  backdrop: '#F3ECE2', // web surround of the phone-width column
  scrim: 'rgba(46, 33, 26, 0.32)', // behind a dialog: cocoa, never black
} as const;

export const fonts = {
  // Interface: Hanken Grotesk, a warm, open grotesque that stays legible small.
  sans: 'HankenGrotesk_400Regular',
  sansMedium: 'HankenGrotesk_500Medium',
  sansBold: 'HankenGrotesk_600SemiBold',
  display: 'HankenGrotesk_600SemiBold', // screen titles
  // Literata, a reading serif, is kept for the cat's name and the odd editorial heading.
  // Everything people read at length (chat, notes, body text) is in Hanken Grotesk.
  voice: 'Literata_400Regular',
  voiceBold: 'Literata_600SemiBold',
} as const;

/**
 * Type scale: size, line height and tracking (px). Pair each with a family from `fonts`
 * (`fontFamily: fonts.sans, ...type.body`) instead of setting sizes inline.
 * Weights: 600 for headings only, 500 for navigation, buttons and small labels, 400 for reading.
 */
export const type = {
  hero: { fontSize: 30, lineHeight: 36, letterSpacing: -0.5 }, // editorial welcome line (Literata 600)
  display: { fontSize: 28, lineHeight: 34, letterSpacing: -0.6 }, // main page heading (Hanken 600)
  petName: { fontSize: 24, lineHeight: 30, letterSpacing: -0.3 }, // the cat's name and the wordmark (Literata 600)
  heading: { fontSize: 24, lineHeight: 30, letterSpacing: -0.4 }, // an editor sheet's title field (Hanken 600)
  section: { fontSize: 16, lineHeight: 24 }, // section and note headings (Hanken 600)
  voice: { fontSize: 17, lineHeight: 26 }, // editorial lines such as the tagline (Literata 400)
  message: { fontSize: 16, lineHeight: 26 }, // chat messages, about 1.6x (Hanken 400)
  body: { fontSize: 16, lineHeight: 24 }, // general body and form fields (Hanken 400)
  bodySm: { fontSize: 15, lineHeight: 22 }, // compact body: pinned notes, field labels (Hanken 400/500)
  nav: { fontSize: 15, lineHeight: 20 }, // navigation (Hanken 500)
  button: { fontSize: 14, lineHeight: 20 }, // button and chip labels (Hanken 500)
  secondary: { fontSize: 13, lineHeight: 18 }, // secondary information (Hanken 400; 500 for small labels)
  caption: { fontSize: 12, lineHeight: 16 }, // captions and tiny labels (Hanken 400/500)
} as const;

/** Space between paragraphs of reading text. */
export const paragraphGap = 12;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Corners: fields and small rows 8, notes 8, controls 12, the composer and quick-add 16, buttons as pills. */
export const radius = { field: 8, note: 8, sm: 12, md: 16, pill: 999 } as const;

export const shadow = {
  /** A paper note held to the door: a hairline edge and a soft drop below. */
  note: '0px 1px 0px 0px rgba(46, 33, 26, 0.06), 0px 14px 28px -14px rgba(46, 33, 26, 0.35)',
  /** The magnet: a domed disc with its own small drop. */
  magnet: 'inset 0px -3px 0px 0px rgba(0, 0, 0, 0.18), 0px 3px 6px 0px rgba(46, 33, 26, 0.3)',
  /** Primary pill: a faint top light and a short drop. */
  button: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.12), 0px 2px 4px -1px rgba(46, 33, 26, 0.3)',
  /** Secondary pill and chips: a cocoa ring. */
  buttonQuiet: 'inset 0px 0px 0px 1px rgba(46, 33, 26, 0.2)',
  input: 'inset 0px 0px 0px 1px rgba(46, 33, 26, 0.2)',
  inputFocus: 'inset 0px 0px 0px 1.5px #2E211A',
  inputError: 'inset 0px 0px 0px 1.5px #B3412E',
  /** The selected item in the sidebar: paper lifted a hair off the oatmeal panel. */
  navItem: '0px 0px 0px 1px rgba(46, 33, 26, 0.06), 0px 1px 2px 0px rgba(46, 33, 26, 0.08)',
} as const;

export const motion = {
  fast: 150,
  base: 300,
  slow: 500,
  decelerate: [0.2, 0, 0, 1] as const,
  outQuint: [0.22, 1, 0.36, 1] as const,
} as const;

/**
 * Web windows at least this wide get the desktop layout: an inset oatmeal sidebar and centred
 * screens. `sidebar` is the room it takes, including `sidebarInset` of cream on every side of the panel.
 */
export const layout = { wideMin: 860, sidebar: 240, sidebarInset: 12, content: 760, calendar: 1040 } as const;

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
