/**
 * Mocha's design tokens: "the fridge door" of a foster home. A cream door with white paper
 * notes and cocoa ink; a cocoa enamel rail on desktop; one caramel magnet that belongs to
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
  rail: '#2E211A', // desktop sidebar: cocoa enamel
  railRaised: '#3B2B22', // a pinned note on the rail
  onRail: '#F6EDE2', // text on the rail (13.4:1)
  onRail2: '#CDBBA8', // secondary text on the rail (8.4:1)
  backdrop: '#F3ECE2', // web surround of the phone-width column
} as const;

export const fonts = {
  // Interface: Hanken Grotesk, a warm, open grotesque that stays legible small.
  sans: 'HankenGrotesk_400Regular',
  sansMedium: 'HankenGrotesk_500Medium',
  sansBold: 'HankenGrotesk_600SemiBold',
  display: 'HankenGrotesk_600SemiBold', // screen titles
  // Mocha's voice: Literata, a reading serif, for replies, the cat's name and notes' titles.
  voice: 'Literata_400Regular',
  voiceBold: 'Literata_600SemiBold',
} as const;

/** Type scale. Letter spacing in px. */
export const type = {
  hero: { fontSize: 34, lineHeight: 40, letterSpacing: -0.6 }, // the welcome line, in Mocha's voice
  display: { fontSize: 30, lineHeight: 36, letterSpacing: -0.75 }, // screen titles
  headingSm: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3 }, // the cat's name, editor titles
  title: { fontSize: 19, lineHeight: 25, letterSpacing: -0.1 }, // a note's title
  voice: { fontSize: 17, lineHeight: 27 }, // Mocha's replies
  body: { fontSize: 16, lineHeight: 24 },
  ui: { fontSize: 15, lineHeight: 20 },
  uiSm: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 13, lineHeight: 18 },
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Paper notes are almost square-cornered; controls are soft; buttons and chips are pills. */
export const radius = { note: 8, sm: 12, md: 16, composer: 22, pill: 999 } as const;

export const shadow = {
  /** A paper note held to the door: a hairline edge and a soft drop below. */
  note: '0px 1px 0px 0px rgba(46, 33, 26, 0.06), 0px 14px 28px -14px rgba(46, 33, 26, 0.35)',
  /** The composer strip. */
  composer: '0px 0px 0px 1px rgba(46, 33, 26, 0.12), 0px 18px 36px -20px rgba(46, 33, 26, 0.3)',
  composerFocus: '0px 0px 0px 1.5px #2E211A, 0px 18px 36px -20px rgba(46, 33, 26, 0.3)',
  /** The magnet: a domed disc with its own small drop. */
  magnet: 'inset 0px -3px 0px 0px rgba(0, 0, 0, 0.18), 0px 3px 6px 0px rgba(46, 33, 26, 0.3)',
  /** Primary pill: a faint top light and a short drop. */
  button: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.12), 0px 2px 4px -1px rgba(46, 33, 26, 0.3)',
  /** Secondary pill and chips: a cocoa ring. */
  buttonQuiet: 'inset 0px 0px 0px 1px rgba(46, 33, 26, 0.2)',
  /** The selected sidebar item, a cream pill on the rail. */
  railItem: '0px 1px 2px 0px rgba(0, 0, 0, 0.25)',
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

/** Web windows at least this wide get the desktop layout: the cocoa rail and centred screens. */
export const layout = { wideMin: 860, sidebar: 264, content: 760, calendar: 1040 } as const;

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
