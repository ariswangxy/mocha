import { colors } from '@/theme';
import { traitsFromText, type BaseCoat, type BodyShape, type CatTraits, type EarShape, type EyeColour, type FurLength, type TailShape } from './catTraits';
import type { Pet } from './types';

/**
 * What a cat looks like, separate from how she moves: every colour, every marking and the shapes
 * to draw, resolved from her traits (catTraits.ts). The drawing (components/CatLayers.tsx) reads
 * only this, and the animation (components/CatCharacter.tsx) never does, so one rig runs every
 * coat and a coat can change under a running animation.
 */
export interface CatAppearance {
  /** A stable name for the look ('brown tabby', 'mocha'): for tests and debugging, never for drawing. */
  key: string;
  coat: {
    /** Head, body, and ears and tail unless they're given their own colour below. */
    fur: string;
    /** A fine outline for pale coats, so a white cat still has a shape on white paper. */
    edge: string | null;
    muzzle: string;
    /** The bib down her chest; null for none. */
    chest: string | null;
    paws: string;
    /** Left and right ear, as seen. */
    ears: [string, string];
    tail: string;
    tailTip: string | null;
    markings: Markings;
  };
  face: {
    innerEar: string;
    nose: string;
    mouth: string;
    /** Whiskers, closed-eye smiles and sleeping eyes: whatever reads against the fur around her eyes. */
    line: string;
    blush: string;
  };
  eyes: {
    /** Left and right, as seen (odd eyes are two colours). */
    iris: [string, string];
    pupil: string;
    glint: string;
  };
  /** Which geometry to draw: each a key into a table in CatLayers. */
  shape: {
    fur: FurLength;
    ears: EarShape;
    tail: TailShape;
    body: BodyShape;
  };
}

/** Coat markings, drawn over the fur and clipped to the shape they sit on. */
export type Markings =
  | { kind: 'none' }
  /** Tabby: the forehead's M, cheek lines, flank stripes and tail rings. */
  | { kind: 'stripes'; color: string }
  /** Calico and tortoiseshell: two colours in patches over the base fur. */
  | { kind: 'patches'; colors: [string, string] }
  /** Colourpoint: a darker mask; the ears, tail and paws carry the same colour (set in `coat`). */
  | { kind: 'mask'; color: string };

const ROSE = colors.mochaRose;
const CREAM = colors.mochaCream;
const INK = colors.ink;
const WHITE_FUR = '#FBF7F0';
const WHITE_SHADE = '#EFE5D6';
const PALE_EDGE = '#DCCDB9';
const BLACK = '#24201E';
const ORANGE = '#C9783A';
const CREAM_FUR = '#E8C9A0';

const STANDARD: CatAppearance['shape'] = { fur: 'short', ears: 'standard', tail: 'standard', body: 'standard' };

/** Mocha herself: dark cocoa, cream muzzle, bib, socks and tail tip, cream eyes. The brand's cat. */
export const MOCHA: CatAppearance = {
  key: 'mocha',
  coat: {
    fur: colors.mocha,
    edge: null,
    muzzle: CREAM,
    chest: CREAM,
    paws: CREAM,
    ears: [colors.mocha, colors.mocha],
    tail: colors.mocha,
    tailTip: CREAM,
    markings: { kind: 'none' },
  },
  face: { innerEar: ROSE, nose: ROSE, mouth: INK, line: CREAM, blush: ROSE },
  eyes: { iris: [CREAM, CREAM], pupil: INK, glint: CREAM },
  shape: STANDARD,
};

/**
 * Each base coat's paints: the fur, a lighter tone (muzzle, chest, paws), a darker one (stripes,
 * tail tip) and the line that reads on the fur. `solid` overrides where the plain coat differs
 * from the patterned one (solid brown is chocolate; a brown tabby is warmer and lighter).
 */
type Tone = { fur: string; light: string; dark: string; line: string; mouth?: string; edge?: string };
const TONES: Record<BaseCoat, Tone> = {
  black: { fur: BLACK, light: '#38302C', dark: '#0E0C0B', line: '#C9BBAA', mouth: '#7A6A60' },
  brown: { fur: '#A47450', light: '#EAD3B4', dark: '#5A3B26', line: '#FAF1E4' },
  orange: { fur: ORANGE, light: '#F4DCBE', dark: '#93491D', line: '#5E2F12' },
  gray: { fur: '#7C8086', light: '#A9ACB0', dark: '#4E5359', line: '#EEF0F1' },
  cream: { fur: CREAM_FUR, light: '#F7E9D4', dark: '#C29561', line: '#6E4526', edge: '#D9BC94' },
  white: { fur: WHITE_FUR, light: WHITE_SHADE, dark: '#E1D3BF', line: '#7A6455', edge: PALE_EDGE },
};
const SOLID: Partial<Record<BaseCoat, Partial<Tone>>> = {
  brown: { fur: '#6B4A36', light: '#A9805F', line: '#F3E2CC' },
};
const solidTone = (c: BaseCoat): Tone => ({ ...TONES[c], ...SOLID[c] });

/** Colourpoint points by coat: seal, blue, flame, cream and lilac. */
const POINTS: Record<BaseCoat, string> = {
  brown: '#5A4436',
  black: '#3E2F27',
  gray: '#767A83',
  orange: '#C27A45',
  cream: '#CFA77A',
  white: '#A79DA4',
};

const EYES: Record<EyeColour, string> = { amber: '#E2B43C', green: '#B8C45A', blue: '#7FB2DC', brown: '#8A5A2E' };

/** `a` moved `t` of the way toward `b` (hex colours). */
function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

type Coat = CatAppearance['coat'];
type Paint = Omit<Coat, 'ears' | 'tail' | 'edge'> & Partial<Pick<Coat, 'ears' | 'tail' | 'edge'>> & { line: string; mouth?: string };

function paint(p: Paint): Pick<CatAppearance, 'coat' | 'face'> {
  const { line, mouth = INK, ears, tail, edge = null, ...coat } = p;
  return {
    coat: { ...coat, edge, ears: ears ?? [coat.fur, coat.fur], tail: tail ?? coat.fur },
    face: { innerEar: ROSE, nose: ROSE, mouth, line, blush: ROSE },
  };
}

/** The coat and face paint for a base coat in a pattern. */
function coatPaint(coat: BaseCoat, pattern: CatTraits['pattern']): Pick<CatAppearance, 'coat' | 'face'> {
  const none = { kind: 'none' } as const;
  switch (pattern) {
    case 'solid': {
      const t = solidTone(coat);
      return paint({ fur: t.fur, edge: t.edge, muzzle: t.light, chest: null, paws: t.light, tailTip: null, markings: none, line: t.line, mouth: t.mouth });
    }
    case 'tabby': {
      const t = TONES[coat];
      return paint({
        fur: t.fur, edge: t.edge, muzzle: t.light, chest: t.light, paws: t.light, tailTip: t.dark,
        markings: { kind: 'stripes', color: t.dark }, line: t.line, mouth: t.mouth,
      });
    }
    case 'tuxedo': {
      const t = solidTone(coat);
      return paint({ fur: t.fur, edge: t.edge, muzzle: WHITE_FUR, chest: WHITE_FUR, paws: WHITE_FUR, tailTip: null, markings: none, line: coat === 'black' ? '#F3EBDF' : t.line });
    }
    case 'calico': {
      // White with two patches: orange and the dark coat; dilute (grey, cream) is cream and grey.
      const warm = coat === 'gray' || coat === 'cream' ? CREAM_FUR : ORANGE;
      const dark = coat === 'white' || coat === 'orange' ? BLACK : coat === 'cream' ? TONES.cream.dark : solidTone(coat).fur;
      return paint({
        fur: WHITE_FUR, edge: PALE_EDGE, muzzle: WHITE_FUR, chest: null, paws: WHITE_FUR, tailTip: dark,
        ears: [warm, dark], tail: warm, markings: { kind: 'patches', colors: [warm, dark] }, line: '#4A3428',
      });
    }
    case 'tortoiseshell': {
      const dilute = coat === 'gray' || coat === 'cream';
      const base = dilute ? '#6E7278' : coat === 'brown' ? '#5A3E2C' : '#2E2320';
      const [warm, warmDark] = dilute ? ['#E0B98C', '#B89470'] : coat === 'brown' ? ['#C98A55', '#8E5A33'] : ['#B5642E', '#7A4426'];
      return paint({
        fur: base, muzzle: dilute ? '#D9B48A' : coat === 'brown' ? '#C08A5C' : '#B97A4B', chest: null,
        paws: dilute ? '#80848A' : coat === 'brown' ? '#6A4B37' : '#3D2F29', tailTip: warm, ears: [warm, base],
        markings: { kind: 'patches', colors: [warm, warmDark] }, line: dilute ? '#F3E6D6' : '#E9C9A6',
      });
    }
    case 'colorpoint': {
      // A pale cat with darker points: mask, ears, tail and paws.
      const point = POINTS[coat];
      const fur = '#F3E8D9';
      return paint({
        fur, edge: PALE_EDGE, muzzle: mix(fur, point, 0.82), chest: null, paws: point, tailTip: null,
        ears: [point, point], tail: point, markings: { kind: 'mask', color: point }, line: point, mouth: '#E9DCCB',
      });
    }
  }
}

/** Her look from her traits: the same traits always give the same look. */
export function appearanceFromTraits(t: CatTraits): CatAppearance {
  return {
    key: `${t.coat} ${t.pattern}`,
    ...coatPaint(t.coat, t.pattern),
    eyes: { iris: [EYES[t.eyes[0]], EYES[t.eyes[1]]], pupil: INK, glint: CREAM },
    shape: { fur: t.fur, ears: t.ears, tail: t.tail, body: t.body },
  };
}

/** Her coat when the profile doesn't say: a plain soft brown, plainly a cat and plainly not Mocha. */
export const UNKNOWN_COAT: CatAppearance = {
  key: 'unknown',
  ...paint({ fur: '#8C776A', muzzle: '#DCCBBB', chest: null, paws: '#DCCBBB', tailTip: null, markings: { kind: 'none' }, line: '#F6EEE4' }),
  eyes: { iris: [EYES.amber, EYES.amber], pupil: INK, glint: CREAM },
  shape: STANDARD,
};

/** Her look from a free-text coat field; the plain fallback when it names no coat. */
export function appearanceFromCoat(text: string | null | undefined): CatAppearance {
  const t = traitsFromText(text);
  return t ? appearanceFromTraits(t) : UNKNOWN_COAT;
}

/** Her look from her profile; the plain fallback while there's no record. */
export function appearanceForPet(pet: Pick<Pet, 'coat'> | null | undefined): CatAppearance {
  return appearanceFromCoat(pet?.coat);
}
