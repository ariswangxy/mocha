import { useId } from 'react';
import { ClipPath, Defs, Ellipse, G, Path } from 'react-native-svg';
import type { CatAppearance } from '@/lib/catAppearance';
import { colors } from '@/theme';

/**
 * The character's paint, layer by layer, in the drawing's 120-unit space. Each function is what
 * one moving layer of the rig (CatCharacter) draws: the rig decides how a layer moves, these
 * decide what it looks like. A layer draws its base shape, then its markings clipped to that
 * shape, so stripes and patches never spill past her outline. Shapes come from the geometry
 * tables below, keyed by `appearance.shape`; the face itself is one shape for every cat, so every
 * coat keeps Mocha's proportions and expressions.
 */

type A = CatAppearance;

/** A left-side path mirrored to the right (x → 120 − x); paths here use only absolute x,y pairs. */
function mirror(d: string): string {
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 === 0 ? String(Math.round((120 - Number(n)) * 100) / 100) : n));
}

type Ear = { ear: string; inner: string | null; crease?: string };
const LEFT_EARS: Record<A['shape']['ears'], Ear> = {
  standard: { ear: 'M37 44 L35 17 L57 33 Z', inner: 'M40.5 36 L40 24.5 L50.5 31.5 Z' },
  rounded: {
    ear: 'M37 44 C35.5 34 35 24 37.5 20.5 C40 18 44 19.5 47.5 22.8 C51 26 54.5 29.5 57 33 Z',
    inner: 'M41 36 C40.2 30.5 40.2 26.8 41.6 25.4 C43.2 24.4 46.2 26.8 50.5 31.5 Z',
  },
  // A fold: the ear tipped forward into a low cap, its inside hidden, a soft crease along it.
  folded: {
    ear: 'M38.5 36.5 C38 29.5 42 24.5 48 24 C53 23.8 56.5 27 57 31.5 C51 31 44.5 32.6 38.5 36.5 Z',
    inner: null,
    crease: 'M42 31.6 C45.4 28.8 50 27.8 54.4 28.6',
  },
};
/** Ear geometry by ear shape, left and right as seen. */
const EARS = Object.fromEntries(
  Object.entries(LEFT_EARS).map(([k, e]) => [
    k,
    { left: e, right: { ear: mirror(e.ear), inner: e.inner && mirror(e.inner), crease: e.crease && mirror(e.crease) } },
  ])
) as Record<A['shape']['ears'], { left: Ear; right: Ear }>;

/** Body geometry by build: the body, the bib, the paws and the ground shadow's half-width. */
const BODIES = {
  standard: {
    body: 'M34 112 C30 92 38 70 60 70 C82 70 90 92 86 112 Z',
    paws: [50.5, 69.5],
    paw: 7.5,
    shadow: 32,
  },
  slim: {
    body: 'M38 112 C35 92 42 70 60 70 C78 70 85 92 82 112 Z',
    paws: [52, 68],
    paw: 6.8,
    shadow: 28,
  },
  round: {
    body: 'M28 112 C22 90 36 70 60 70 C84 70 98 90 92 112 Z',
    paws: [49, 71],
    paw: 8.2,
    shadow: 37,
  },
} as const;
const CHEST = 'M51 74 C52 86 56 93 60 95 C64 93 68 86 69 74 C64 77 56 77 51 74 Z';
/** Where flank markings may go (clipped to the body, so one set fits every build). */
const FLANKS = { left: 'M30 84 C38 80 46 84 46 92 C46 100 40 104 30 104 Z', right: 'M90 78 C80 76 72 80 73 88 C74 96 82 99 90 98 Z' };

/** Tail geometry: the stroke, its tip, its width, and the tabby rings' spacing. */
const TAILS = {
  standard: { d: 'M82 107 C99 109 110 97 104 82', tip: 'M105.6 87.5 C105.4 85.2 104.9 83.4 104 82', width: 8, rings: '3 5.5' },
  fluffy: { d: 'M82 107 C99 109 110 97 104 82', tip: 'M105.8 88.5 C105.5 85.6 105 83.5 104 82', width: 12.5, rings: '3.5 6' },
  short: { d: 'M82 107 C88 108.5 94 106 95.5 101', tip: 'M95.2 103.4 C95.5 102.6 95.6 101.8 95.5 101', width: 8.5, rings: '2.5 4.5' },
} as const;

/** Cheek tufts by fur length, behind the head; long fur also has a ruff under the chin. */
const TUFTS = {
  short: null,
  medium: 'M35.5 49.5 L31 52.6 L35 54.5 L32.5 57.6 L38.5 57.8 Z',
  long: 'M36 47 L28.5 51.5 L34 53.5 L29.5 58 L38 58.5 Z',
} as const;
const RUFF = 'M45 72.5 L47.5 79 L51.5 74.5 L55.5 80.5 L60 75.5 L64.5 80.5 L68.5 74.5 L72.5 79 L75 72.5 Z';

/** The head: one shape for every coat, so faces keep Mocha's proportions. */
const HEAD = { cx: 60, cy: 50, rx: 27, ry: 23 };
const MUZZLE = 'M48 61 C48 55 54 54 60 57 C66 54 72 55 72 61 C72 67 66 70 60 70 C54 70 48 67 48 61 Z';
const EDGE = 1.3; // pale coats' outline, in drawing units

/** A unique, url()-safe id per drawing, so two cats on a page never share a clip path. */
function useClipId(part: string) {
  return `cat-${part}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export function GroundShadow({ a }: { a: A }) {
  return <Ellipse cx={60} cy={113.5} rx={BODIES[a.shape.body].shadow} ry={2.8} fill={colors.ink} opacity={0.09} />;
}

export function TailArt({ a }: { a: A }) {
  const t = TAILS[a.shape.tail];
  const { coat } = a;
  const rings = coat.markings.kind === 'stripes' ? coat.markings.color : null;
  return (
    <>
      {coat.edge ? <Path d={t.d} stroke={coat.edge} strokeWidth={t.width + EDGE * 2} strokeLinecap="round" fill="none" /> : null}
      <Path d={t.d} stroke={coat.tail} strokeWidth={t.width} strokeLinecap="round" fill="none" />
      {rings ? <Path d={t.d} stroke={rings} strokeWidth={t.width} strokeDasharray={t.rings} strokeDashoffset={-6} fill="none" /> : null}
      {coat.tailTip ? <Path d={t.tip} stroke={coat.tailTip} strokeWidth={t.width} strokeLinecap="round" fill="none" /> : null}
    </>
  );
}

export function BodyArt({ a }: { a: A }) {
  const g = BODIES[a.shape.body];
  const { coat } = a;
  const clip = useClipId('body');
  const m = coat.markings;
  return (
    <>
      <Path d={g.body} fill={coat.fur} stroke={coat.edge ?? undefined} strokeWidth={coat.edge ? EDGE : undefined} />
      {m.kind === 'stripes' || m.kind === 'patches' ? (
        <>
          <Defs>
            <ClipPath id={clip}>
              <Path d={g.body} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${clip})`}>
            {m.kind === 'stripes' ? (
              <Path
                d="M33 86 Q40 87 43 92 M32 96 Q39 96.5 42 101 M87 86 Q80 87 77 92 M88 96 Q81 96.5 78 101 M54 72.5 Q60 75 66 72.5"
                stroke={m.color}
                strokeWidth={2.4}
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <>
                <Path d={FLANKS.left} fill={m.colors[0]} />
                <Path d={FLANKS.right} fill={m.colors[1]} />
              </>
            )}
          </G>
        </>
      ) : null}
      {coat.chest ? <Path d={CHEST} fill={coat.chest} /> : null}
      {a.shape.fur === 'long' ? <Path d={RUFF} fill={coat.chest ?? coat.muzzle} stroke={coat.chest ?? coat.muzzle} strokeWidth={1.2} strokeLinejoin="round" /> : null}
      {g.paws.map((cx) => (
        <Ellipse key={cx} cx={cx} cy={110.5} rx={g.paw} ry={4.2} fill={coat.paws} stroke={coat.edge ?? undefined} strokeWidth={coat.edge ? EDGE : undefined} />
      ))}
    </>
  );
}

/** One ear, `left` or `right` as seen. The right one flicks, so it's its own layer in the rig. */
export function EarArt({ a, side }: { a: A; side: 'left' | 'right' }) {
  const e = EARS[a.shape.ears][side];
  const fill = a.coat.ears[side === 'left' ? 0 : 1];
  return (
    <>
      {a.coat.edge ? <Path d={e.ear} fill={a.coat.edge} stroke={a.coat.edge} strokeWidth={5 + EDGE * 2} strokeLinejoin="round" /> : null}
      <Path d={e.ear} fill={fill} stroke={fill} strokeWidth={5} strokeLinejoin="round" />
      {e.inner ? <Path d={e.inner} fill={a.face.innerEar} opacity={0.6} /> : null}
      {e.crease ? <Path d={e.crease} stroke={a.face.line} strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.45} /> : null}
    </>
  );
}

/** The face that turns and tilts: head, markings, whiskers, muzzle, nose and mouth. */
export function FaceArt({ a }: { a: A }) {
  const { coat, face } = a;
  const clip = useClipId('head');
  const m = coat.markings;
  const tuft = TUFTS[a.shape.fur];
  const tufts = tuft ? `${tuft} ${mirror(tuft)}` : null;
  return (
    <>
      {tufts ? (
        <>
          {coat.edge ? <Path d={tufts} fill={coat.edge} stroke={coat.edge} strokeWidth={2 + EDGE * 2} strokeLinejoin="round" /> : null}
          <Path d={tufts} fill={coat.fur} stroke={coat.fur} strokeWidth={2} strokeLinejoin="round" />
        </>
      ) : null}
      <Ellipse {...HEAD} fill={coat.fur} stroke={coat.edge ?? undefined} strokeWidth={coat.edge ? EDGE : undefined} />
      {m.kind !== 'none' ? (
        <>
          <Defs>
            <ClipPath id={clip}>
              <Ellipse {...HEAD} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${clip})`}>
            {m.kind === 'stripes' ? (
              // The tabby's forehead M, and two lines out along each cheek.
              <Path
                d="M60 29 L60 37 M54 30.5 L55.6 37.6 M66 30.5 L64.4 37.6 M32.5 46.5 L40 49 M33 52.5 L40.5 53.5 M87.5 46.5 L80 49 M87 52.5 L79.5 53.5"
                stroke={m.color}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            ) : m.kind === 'patches' ? (
              <>
                <Path d="M30 24 C42 21 56 25 57.5 33 C58.5 39 52.5 40.5 46 39 C40 37.8 34.5 41.5 31.5 48 Z" fill={m.colors[0]} />
                <Path d="M65 24 C73 24.5 84 28 90 37 L90 55 C86 52.5 82.5 47 80.5 42 C78 37.5 72 36.5 68 34 C65 31.8 64 28 65 24 Z" fill={m.colors[1]} />
              </>
            ) : (
              // Colourpoint: the mask, darkest over the muzzle and shading out between the eyes,
              // in two flat steps rather than a gradient.
              <>
                <Path d="M60 33 C69 36 83 46 83 58 C83 69 72 75 60 75 C48 75 37 69 37 58 C37 46 51 36 60 33 Z" fill={m.color} opacity={0.22} />
                <Path d="M60 41 C66 44 77 51 77 60 C77 68.5 69 73 60 73 C51 73 43 68.5 43 60 C43 51 54 44 60 41 Z" fill={m.color} opacity={0.5} />
              </>
            )}
          </G>
        </>
      ) : null}
      <Path d="M47 59 L34 56.5 M47 62 L35 64 M73 59 L86 56.5 M73 62 L85 64" stroke={face.line} strokeWidth={1.1} strokeLinecap="round" opacity={0.55} />
      <Path d={MUZZLE} fill={coat.muzzle} />
      <Path d="M57.2 56.4 Q60 55.4 62.8 56.4 Q61.6 59.2 60 59.6 Q58.4 59.2 57.2 56.4 Z" fill={face.nose} />
      <Path d="M60 59.6 L60 61.4 M60 61.4 Q57.8 63.8 55.6 62.2 M60 61.4 Q62.2 63.8 64.4 62.2" stroke={face.mouth} strokeWidth={1.3} strokeLinecap="round" fill="none" />
    </>
  );
}

/** The open eyes, which blink. */
export function EyeArt({ a }: { a: A }) {
  return (
    <>
      <Ellipse cx={49} cy={46} rx={5.4} ry={5.8} fill={a.eyes.iris[0]} />
      <Ellipse cx={71} cy={46} rx={5.4} ry={5.8} fill={a.eyes.iris[1]} />
    </>
  );
}

/** The pupils and their glints, which follow her gaze. */
export function PupilArt({ a }: { a: A }) {
  return (
    <>
      <Ellipse cx={49} cy={46.5} rx={2.7} ry={3.9} fill={a.eyes.pupil} />
      <Ellipse cx={71} cy={46.5} rx={2.7} ry={3.9} fill={a.eyes.pupil} />
      <Ellipse cx={50.1} cy={44.6} rx={1} ry={1} fill={a.eyes.glint} />
      <Ellipse cx={72.1} cy={44.6} rx={1} ry={1} fill={a.eyes.glint} />
    </>
  );
}

/** Happy: eyes closed into smiles, and a blush. */
export function HappyArt({ a }: { a: A }) {
  return (
    <>
      <Path d="M43.5 48 Q49 41.5 54.5 48 M65.5 48 Q71 41.5 76.5 48" stroke={a.face.line} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <Ellipse cx={41.5} cy={56} rx={4.2} ry={2.3} fill={a.face.blush} opacity={0.55} />
      <Ellipse cx={78.5} cy={56} rx={4.2} ry={2.3} fill={a.face.blush} opacity={0.55} />
    </>
  );
}

/** Asleep: eyes closed into soft downward curves. */
export function SleepArt({ a }: { a: A }) {
  return <Path d="M43.5 46 Q49 50.5 54.5 46 M65.5 46 Q71 50.5 76.5 46" stroke={a.face.line} strokeWidth={2.4} strokeLinecap="round" fill="none" />;
}
