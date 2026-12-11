/**
 * What a cat is like, as independent traits: base coat, pattern, eyes, fur length, ears, tail and
 * body. Plain names only; catAppearance.ts turns them into paint and shapes for the character,
 * and the character's animation never reads them. Also: reading a free-text coat field ("Brown
 * tabby, short hair", "Seal point Siamese, blue eyes", "fluffy grey Scottish fold") into traits.
 * No imports, so the tests run it directly.
 */

export type BaseCoat = 'black' | 'brown' | 'orange' | 'gray' | 'cream' | 'white';
export type Pattern = 'solid' | 'tabby' | 'tuxedo' | 'calico' | 'tortoiseshell' | 'colorpoint';
export type EyeColour = 'green' | 'amber' | 'blue' | 'brown';
export type FurLength = 'short' | 'medium' | 'long';
export type EarShape = 'standard' | 'folded' | 'rounded';
export type TailShape = 'standard' | 'fluffy' | 'short';
export type BodyShape = 'slim' | 'round' | 'standard';

export interface CatTraits {
  /** The coat's colour; for tuxedo, calico and tortoiseshell its darker colour, for a colourpoint its points. */
  coat: BaseCoat;
  pattern: Pattern;
  /** Left and right, as seen: odd eyes are two colours. */
  eyes: [EyeColour, EyeColour];
  fur: FurLength;
  ears: EarShape;
  tail: TailShape;
  body: BodyShape;
}

export const BASE_COATS: BaseCoat[] = ['black', 'brown', 'orange', 'gray', 'cream', 'white'];
export const PATTERNS: Pattern[] = ['solid', 'tabby', 'tuxedo', 'calico', 'tortoiseshell', 'colorpoint'];
export const EYE_COLOURS: EyeColour[] = ['green', 'amber', 'blue', 'brown'];
export const FUR_LENGTHS: FurLength[] = ['short', 'medium', 'long'];
export const EAR_SHAPES: EarShape[] = ['standard', 'folded', 'rounded'];
export const TAIL_SHAPES: TailShape[] = ['standard', 'fluffy', 'short'];
export const BODY_SHAPES: BodyShape[] = ['slim', 'round', 'standard'];

/** The eye colour a coat usually comes with, when the profile doesn't say. */
export function usualEyes(coat: BaseCoat, pattern: Pattern): EyeColour {
  if (pattern === 'colorpoint') return 'blue';
  if (coat === 'gray' && pattern === 'solid') return 'green';
  return 'amber';
}

/** A cat with these coat traits and everything else as usual. */
export function traits(coat: BaseCoat, pattern: Pattern, rest: Partial<Omit<CatTraits, 'coat' | 'pattern'>> = {}): CatTraits {
  const eye = usualEyes(coat, pattern);
  return { coat, pattern, eyes: [eye, eye], fur: 'short', ears: 'standard', tail: 'standard', body: 'standard', ...rest };
}

/**
 * The named coats, as people write them in the coat field: what the landing page offers and what
 * a profile's coat most often says. `text` is what goes in the coat field.
 */
export const NAMED_COATS = [
  { id: 'brown-tabby', text: 'Brown tabby', traits: traits('brown', 'tabby') },
  { id: 'orange-tabby', text: 'Orange tabby', traits: traits('orange', 'tabby') },
  { id: 'black', text: 'Black', traits: traits('black', 'solid') },
  { id: 'gray', text: 'Gray', traits: traits('gray', 'solid') },
  { id: 'white', text: 'White', traits: traits('white', 'solid') },
  { id: 'tuxedo', text: 'Tuxedo', traits: traits('black', 'tuxedo') },
  { id: 'calico', text: 'Calico', traits: traits('black', 'calico') },
  { id: 'tortoiseshell', text: 'Tortoiseshell', traits: traits('black', 'tortoiseshell') },
  { id: 'colorpoint', text: 'Colorpoint', traits: traits('brown', 'colorpoint') },
] as const satisfies readonly { id: string; text: string; traits: CatTraits }[];

/** Eye phrases ("blue eyes", "eyes: green", "odd-eyed"), taken out before the coat is read. */
const EYE_PHRASES = /\b[\w-]+[\s-]eye[ds]?\b|\beyes?\W+\w+/g;
/** Ear and tail phrases, taken out before reading the body ("rounded ears" is not a round cat). */
const PART_PHRASES = /\b[\w-]+[\s-](ears?|tail)\b/g;

const lower = (text: string | null | undefined) => (text ?? '').toLowerCase();

function patternOf(c: string): Pattern | null {
  if (/tortie|tortoise|torbie/.test(c)) return 'tortoiseshell';
  if (/calico|tricolou?r/.test(c)) return 'calico';
  if (/colou?r[\s-]?point|\bpoint(ed)?\b|siamese|himalayan|birman|ragdoll|balinese/.test(c)) return 'colorpoint';
  if (/tuxedo/.test(c)) return 'tuxedo';
  // Stripes outrank white patches: a tabby with a white chest is drawn as a tabby.
  if (/tabby|mackerel|classic|striped|stripes/.test(c)) return 'tabby';
  if (/bicolou?r|(\band|&|\/|\bwith)\s*white\b|\bwhite\s*(and|&|\/)\s*\w+|white (chest|paws|socks|bib|mitts)/.test(c)) return 'tuxedo';
  return null;
}

const COAT_WORDS: [RegExp, BaseCoat][] = [
  [/black|ebony|bombay|seal/, 'black'],
  [/brown|chocolate|chestnut|cinnamon/, 'brown'],
  [/orange|ginger|marmalade|\bred\b|flame/, 'orange'],
  [/gr[ae]y|\bblue\b|silver|smoke|russian|lilac/, 'gray'],
  [/cream|buff|fawn|beige/, 'cream'],
];

/** The first colour the text names; white only when it names no other (in "black and white" she's black with white). */
function coatOf(c: string): BaseCoat | null {
  let best: { at: number; coat: BaseCoat } | null = null;
  for (const [re, coat] of COAT_WORDS) {
    const m = c.match(re);
    if (m && m.index !== undefined && (!best || m.index < best.at)) best = { at: m.index, coat };
  }
  if (best) return best.coat;
  return /white|albino/.test(c) ? 'white' : null;
}

/**
 * Traits from the coat field, or null when it names no coat at all (the character then shows a
 * plain fallback). A colour without a pattern is solid, except brown and orange, which in cats
 * almost always means tabby; a pattern without a colour takes its classic one.
 */
export function traitsFromText(text: string | null | undefined): CatTraits | null {
  const all = lower(text);
  const c = all.replace(EYE_PHRASES, ' ');
  if (!c.trim()) return null;
  let pattern = patternOf(c);
  let coat = coatOf(c);
  if (!pattern && !coat) return null;
  // "White and black" reads as a tuxedo, but a cat that is only white is solid.
  if (pattern === 'tuxedo' && coat === 'white') pattern = 'solid';
  if (!pattern) pattern = coat === 'brown' || coat === 'orange' ? 'tabby' : 'solid';
  if (!coat) coat = pattern === 'colorpoint' || pattern === 'tabby' ? 'brown' : 'black';
  // A colourpoint's "seal" points are dark brown, not black.
  if (pattern === 'colorpoint' && (coat === 'black' || /seal/.test(c))) coat = 'brown';
  // Dilute calico and tortie: grey with cream.
  if ((pattern === 'calico' || pattern === 'tortoiseshell') && /dilute/.test(c)) coat = 'gray';
  const usual = usualEyes(coat, pattern);
  const fur = furFromText(c);
  const rest = c.replace(PART_PHRASES, ' ');
  return {
    coat,
    pattern,
    eyes: eyesFromText(all) ?? [usual, usual],
    fur,
    ears: /\bfold|folded/.test(c) ? 'folded' : /round(ed)?[\s-](ears?|ear tips)/.test(c) ? 'rounded' : 'standard',
    tail: /bob[\s-]?tail|short[\s-]tail|stub|manx|no tail/.test(c) ? 'short' : /fluffy[\s-]tail|bushy|plume/.test(c) || fur === 'long' ? 'fluffy' : 'standard',
    body: /slim|slender|lean|lanky|skinny|thin|oriental|siamese/.test(rest) ? 'slim' : /\bround|chubby|chonky|stocky|plump|cobby|chunky|heavy|\bbig\b|\bfat\b/.test(rest) ? 'round' : 'standard',
  };
}

const EYE_WORDS: [RegExp, EyeColour][] = [
  [/blue/, 'blue'],
  [/green|hazel/, 'green'],
  [/brown/, 'brown'],
  [/amber|gold|yellow|copper|orange/, 'amber'],
];

/** Her eye colours, left and right, when the text names them; null when it doesn't. */
export function eyesFromText(text: string | null | undefined): [EyeColour, EyeColour] | null {
  const c = lower(text);
  if (/odd[\s-]?eyed|odd eyes|heterochrom/.test(c)) return ['blue', 'amber'];
  const said = c.match(/([\w]+)[\s-]eye[ds]?|eyes?\W+(\w+)/);
  const word = said?.[1] ?? said?.[2];
  const hit = word ? EYE_WORDS.find(([re]) => re.test(word)) : undefined;
  return hit ? [hit[1], hit[1]] : null;
}

/** Fur length from the text or a breed known for it. */
export function furFromText(text: string | null | undefined): FurLength {
  const c = lower(text);
  if (/medium[\s-]?(hair|fur|length)|semi[\s-]?long/.test(c)) return 'medium';
  if (/long|fluff|maine coon|persian|ragdoll|norwegian|siberian|himalayan|birman|balinese/.test(c)) return 'long';
  return 'short';
}
