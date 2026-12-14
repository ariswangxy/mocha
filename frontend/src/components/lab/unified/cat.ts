/**
 * EXPERIMENT (the kitten lab, unified engine): Mocha as a character in the room's own world.
 *
 * Her pieces are the landing page's own painting (the <Kitten/> SVG, its filters and all),
 * rasterized once into bitmaps, so the gouache is identical and never repainted. What the painting
 * doesn't have (her shins, hocks and back paws, which it folds out of sight) is painted the same
 * way, through her own fur and pencil filters, in her own colours (art.ts).
 *
 * The rig is solved every frame in her own space (the drawing's units, origin on the ground under
 * her belly) and placed in the room by her position, so everything she touches shares her
 * coordinates:
 *   spine  two frames, hips and chest: the torso's painting is drawn in thin slices between them,
 *          so her back can round, dip, stretch and rock with her weight as she walks
 *   head   on the chest, held up when she stands, steadied against the walk; ears move on their own
 *   legs   two-bone IK to a foot target each (on the floor, on a toy, reaching), the forelegs from
 *          shoulders that ride up into her chest when she stands and slide with each stride, the
 *          hind legs as thigh (her painted haunch), shin and hock, the paw kept level
 *   tail   from the base of her spine, swaying with her stride
 *
 * With her spine straight and her legs folded she is exactly the painting.
 */
import { LEGS } from '@/components/landing/roomArt.web';

export type Vec = [number, number];
export type Sprite = { img: CanvasImageSource; x: number; y: number; w: number; h: number };
/** A limb piece: its bitmap, the joint it hangs from, and the angle its bone is painted at. */
export type Bone = { sprite: Sprite; pivot: Vec; angle0: number };
export type CatArt = {
  torso: Sprite;
  loaf: Sprite;
  tail: Sprite;
  head: Sprite;
  ears: Record<'back' | 'front', Sprite>;
  eyes: Sprite;
  pupils: Sprite;
  happy: Sprite;
  sleep: Sprite;
  fore: Record<'near' | 'far', [Bone, Bone, Bone]>;
  pads: Sprite;
  /** thigh (the painted haunch), shin, hock; the paw is drawn level, `toes` are the painted folded toes */
  hind: Record<'near' | 'far', { thigh: Bone; shin: Bone; hock: Bone; paw: Sprite; toes: Sprite }>;
};

const D = Math.PI / 180;
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
const lerpAngle = (a: number, b: number, t: number) => a + wrap(b - a) * t;
const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
const rot = (v: Vec, deg: number): Vec => {
  const c = Math.cos(deg * D);
  const s = Math.sin(deg * D);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const len = (v: Vec) => Math.hypot(v[0], v[1]);
const angleOf = (v: Vec) => Math.atan2(v[1], v[0]) / D;
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Her own space: the drawing's units; the origin is the ground under the middle of her belly. */
export const ANCHOR: Vec = [375, 335];
/** What her whole body pitches and lifts about. */
const PIVOT: Vec = [375, 330];
/** Where her spine bends: the middle of her back. Slices behind `SEAM[0]` go with her hips, ahead of `SEAM[1]` with her chest. */
const SPINE: Vec = [360, 252];
const SEAM: Vec = [300, 430];
const NECK: Vec = [446, 300];
const TAIL_BASE: Vec = [244, 214];
/** Ear bases on the head painting (the far ear behind the face, the near one in front of it). */
export const EAR = { back: [446, 242] as Vec, front: [500, 246] as Vec };

/**
 * Hind legs. The thigh is her painted haunch: from the hip (high in it) to the knee (its foot end),
 * painted at `drawn` degrees. Shin (knee to hock) and hock (to the back of the paw) are new.
 */
export const HIND = {
  near: { hip: [292, 236] as Vec, knee: [315, 300] as Vec, lens: [0, 46, 31], widths: [32, 15, 14], paw: 13 },
  far: { hip: [262, 244] as Vec, knee: [257, 300] as Vec, lens: [0, 43, 29], widths: [26, 13, 12], paw: 11 },
};
for (const s of [HIND.near, HIND.far]) s.lens[0] = len(sub(s.knee, s.hip));
export const THIGH_DRAWN = { near: angleOf(sub(HIND.near.knee, HIND.near.hip)), far: angleOf(sub(HIND.far.knee, HIND.far.hip)) };

const FORE_LENS = {
  near: [len(sub(LEGS.near.E, LEGS.near.S)), len(sub(LEGS.near.W, LEGS.near.E)), len(sub(LEGS.near.T, LEGS.near.W))],
  far: [len(sub(LEGS.far.E, LEGS.far.S)), len(sub(LEGS.far.W, LEGS.far.E)), len(sub(LEGS.far.T, LEGS.far.W))],
};
/** Standing, her shoulder sits up inside her chest, so the upper arm is hidden in it and the leg drops straight. */
const SHOULDER_UP: Vec = [-8, -30];
/** Sitting, her thigh (the painted haunch) lies forward along the floor at this angle. */
const SIT_THIGH = 34;
// The painted folds she lies in (world angles in her body's frame, degrees): forelegs along the
// cushion, or tucked under her as a loaf.
const FORE_REST = { near: LEGS.near.drawn.map((d, i) => d + LEGS.near.turn[i]), far: LEGS.far.drawn.map((d, i) => d + LEGS.far.turn[i]) };
const FORE_FOLD = { near: [22, 188, 168], far: [28, 192, 172] };
/** Joint angles as the upper bone's angle, then each bone relative to the one before. */
const toLocal = (w: number[]) => w.map((v, i) => (i === 0 ? v : wrap(v - w[i - 1])));
const toWorld = (l: number[]) => l.reduce<number[]>((acc, v, i) => acc.concat(i === 0 ? v : acc[i - 1] + v), []);

/** Everything about how she holds herself. Tweened (GSAP) and read every frame. */
export type Pose = {
  lift: number; // body raised off the ground (drawing units)
  pitch: number; // body pitch, degrees; negative lifts her chest
  spine: number; // bend of her back, degrees: + rounds it (hips and chest both tip down), - dips it
  stretch: number; // her spine longer (+) or bunched (-), as a fraction
  neck: number; // 0..1: head held up off her chest
  stand: number; // 0: forelegs in their painted fold; 1: on their feet (IK)
  loaf: number; // 0..1: forelegs tucked away under her, the loaf belly shown
  hind: number; // 0..1: hind legs out (lying, they're folded into the painted haunch)
  sitHind: number; // 0..1: hind legs folded under her as she sits (hocks flat on the floor)
  foreStep: number; // forefeet moved forward along the floor (a stretch, a reach)
  hindStep: number; // hind feet moved forward (+, under her as she sits) or back (-)
  reach: number; // 0..1: forelegs reaching for a target
  headTurn: number; // degrees, on top of the gaze
  ears: number; // -1 pricked forward, 0 as painted, 1 flat back
  tail: number; // degrees
  tailWave: number; // amplitude of the tail's sway, degrees
  wiggle: number; // rump wiggle before a pounce, 0..1
  open: number; // eyes open
  happy: number; // eyes squeezed happy
  sleep: number; // eyes shut asleep
  blink: number; // 1 open, 0 shut
  pupil: number; // pupil size
  knead: number; // 0..1, paws treading while she lies
  zs: number; // her z's, 0..1
};

const NONE = { spine: 0, stretch: 0, neck: 0, sitHind: 0, foreStep: 0, hindStep: 0, reach: 0, ears: 0, wiggle: 0, knead: 0 };
export const POSTURES = {
  sleep: { ...NONE, lift: 0, pitch: -12, stand: 0, loaf: 1, hind: 0, headTurn: 9, tail: -26, tailWave: 2, open: 0, happy: 0, sleep: 1, zs: 1 },
  lie: { ...NONE, lift: 0, pitch: 0, stand: 0, loaf: 0, hind: 0, headTurn: 0, tail: 0, tailWave: 5, open: 1, happy: 0, sleep: 0, zs: 0 },
  // curled up tight: back rounded, head tucked down, tail tucked in behind her
  curl: { ...NONE, lift: 6, pitch: -15, spine: 36, stretch: -0.16, stand: 0, loaf: 1, hind: 0, headTurn: 18, tail: 150, tailWave: 1, open: 0, happy: 0, sleep: 1, zs: 1 },
  stand: { ...NONE, lift: 54, pitch: -5, stretch: -0.04, neck: 1, stand: 1, loaf: 0, hind: 1, headTurn: 0, tail: 10, tailWave: 6, open: 1, sleep: 0, zs: 0 },
  stalk: { ...NONE, lift: 30, pitch: 5, spine: -7, neck: 0.25, stand: 1, loaf: 0, hind: 1, headTurn: 7, ears: -0.6, tail: -20, tailWave: 3, open: 1, sleep: 0, zs: 0 },
  crouch: { ...NONE, lift: 15, pitch: 6, spine: -3, stretch: -0.05, neck: 0, stand: 1, loaf: 0, hind: 1, headTurn: 9, ears: -0.4, tail: -24, tailWave: 1, open: 1, sleep: 0, zs: 0 },
  air: { ...NONE, lift: 48, pitch: -8, spine: -6, stretch: 0.1, neck: 0.6, stand: 1, loaf: 0, hind: 1, reach: 1, headTurn: -2, ears: 0.3, tail: -30, tailWave: 0, open: 1, sleep: 0, zs: 0 },
  // on her haunches: chest up, back softly rounded, hind legs folded flat under her, forelegs straight
  sit: { ...NONE, lift: 68, pitch: -46, spine: 24, stretch: -0.14, neck: 1, stand: 1, loaf: 0, hind: 0, sitHind: 1, foreStep: 8, headTurn: 0, tail: 34, tailWave: 4, open: 1, sleep: 0, zs: 0 },
  // in the box: sat low, her tail tucked down inside it rather than curled up past its side
  boxSit: { ...NONE, lift: 68, pitch: -46, spine: 24, stretch: -0.14, neck: 1, stand: 1, loaf: 0, hind: 0, sitHind: 1, foreStep: 8, headTurn: 0, tail: 90, tailWave: 3, open: 1, sleep: 0, zs: 0 },
  // up on her hind legs, forepaws on something high (the box's edge), looking over it
  peek: { ...NONE, lift: 86, pitch: -58, spine: 4, stretch: -0.06, neck: 1, stand: 1, loaf: 0, hind: 1, hindStep: 10, headTurn: 14, ears: -0.8, tail: 4, tailWave: 7, open: 1, sleep: 0, zs: 0 },
  // the long stretch on waking: forelegs out in front, chest low, rear up, tail high
  bow: { ...NONE, lift: 44, pitch: 20, spine: -12, stretch: 0.12, neck: 0.2, stand: 1, loaf: 0, hind: 1, foreStep: 70, hindStep: -6, headTurn: -6, ears: 0.2, tail: 40, tailWave: 2, open: 0.6, sleep: 0, zs: 0 },
} satisfies Record<string, Partial<Pose>>;

export const restingPose = (): Pose => ({ ...POSTURES.sleep, blink: 1, pupil: 1, happy: 0 });

/** Two bones from `root` toward `target` (a, b long); `bend` +1 puts the joint behind, -1 in front. */
function ik(root: Vec, target: Vec, a: number, b: number, bend: 1 | -1): [number, number] {
  const v = sub(target, root);
  const d = Math.min(Math.max(len(v), Math.abs(a - b) + 0.5), a + b - 0.5);
  const base = angleOf(v);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const alpha = Math.acos(Math.min(1, Math.max(-1, cosA))) / D;
  const upper = base + bend * alpha;
  const elbow = add(root, rot([a, 0], upper));
  const tip = add(root, rot([d, 0], base));
  return [upper, angleOf(sub(tip, elbow))];
}

/** A 2D affine transform [a b c d e f], applied as x' = a x + c y + e, y' = b x + d y + f. */
export type M = [number, number, number, number, number, number];
const mul = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const T = (x: number, y: number): M => [1, 0, 0, 1, x, y];
const R = (deg: number): M => {
  const c = Math.cos(deg * D);
  const s = Math.sin(deg * D);
  return [c, s, -s, c, 0, 0];
};
const about = (p: Vec, deg: number): M => mul(T(p[0], p[1]), mul(R(deg), T(-p[0], -p[1])));
export const apply = (m: M, p: Vec): Vec => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];

/** One end of her spine: turned about SPINE, and moved, inside her body's frame. */
type End = { turn: number; dx: number; dy: number };
/** Her body's frame (lift, pitch, wiggle), and her spine's two ends within it. */
type Spine = { base: M; hips: End; chest: End };
const endM = (s: Spine, e: End): M => mul(s.base, mul(T(e.dx, e.dy), about(SPINE, e.turn)));
/** The frame at a point along her back: the two ends blended (rigidly) by how far forward it is. */
export const spineAt = (s: Spine, x: number): M => {
  const w = smooth(SEAM[0], SEAM[1], x);
  return endM(s, { turn: mixN(s.hips.turn, s.chest.turn, w), dx: mixN(s.hips.dx, s.chest.dx, w), dy: mixN(s.hips.dy, s.chest.dy, w) });
};

/** Bobbing from her walk, added to the pose's own spine (drawing units, degrees). */
export type Sway = { chestUp: number; hipsUp: number; tail: number; head: number };
export const STILL: Sway = { chestUp: 0, hipsUp: 0, tail: 0, head: 0 };

export function spineOf(p: Pose, t: number, sway: Sway = STILL): Spine {
  const wig = p.wiggle * Math.sin(t * 34) * 2.6;
  const base = mul(T(wig * 1.6, -p.lift), about(PIVOT, p.pitch + wig));
  return {
    base,
    hips: { turn: -p.spine / 2 - wig * 0.6, dx: -p.stretch * 26, dy: -sway.hipsUp },
    chest: { turn: p.spine / 2, dx: p.stretch * 44, dy: -sway.chestUp },
  };
}
/** Her body's frame as one piece (at the middle of her back), for things that only need roughly where she is. */
export const bodyMatrix = (p: Pose, t: number): M => spineAt(spineOf(p, t), SPINE[0]);

export type Feet = { fore: Record<'near' | 'far', Vec>; hind: Record<'near' | 'far', Vec> };
export type Solved = {
  spine: Spine;
  hips: M;
  chest: M;
  head: M;
  /** each ear's turn about its base, in the head's own frame */
  ears: Record<'back' | 'front', number>;
  tail: M;
  fore: Record<'near' | 'far', { root: Vec; angles: number[] }>;
  hind: Record<'near' | 'far', { root: Vec; angles: number[]; toe: Vec; pawTilt: number }>;
};

const foreRoot = (p: Pose, chest: M, side: 'near' | 'far') => {
  // sitting upright the shoulder stays low in the chest, so the forelegs reach the floor straight
  const up = p.stand * (1 - 0.7 * p.sitHind);
  return apply(chest, add(LEGS[side].S, [SHOULDER_UP[0] * up, SHOULDER_UP[1] * up]));
};

/** Ground under her shoulders and hips for a pose, in her own space: where her feet stand. */
export function neutralFeet(p: Pose, t: number): Feet {
  const s = spineOf(p, t);
  const chest = endM(s, s.chest);
  const hips = endM(s, s.hips);
  const g = ANCHOR[1];
  const sh = (side: 'near' | 'far') => foreRoot(p, chest, side)[0];
  const hp = (side: 'near' | 'far') => apply(hips, HIND[side].hip)[0];
  return {
    fore: { near: [sh('near') + 12 + p.foreStep, g], far: [sh('far') + 2 + p.foreStep, g] },
    hind: { near: [hp('near') + 20 + p.hindStep, g], far: [hp('far') + 10 + p.hindStep, g] },
  };
}

export const STRIDE = 64; // drawing units per gait cycle
/**
 * Her walk: a four-beat gait whose phase is the distance travelled (so a planted foot never
 * slides), lifting each foot over a soft arc. Returns how her weight rides on it: each end of her
 * spine is highest as its legs pass under it, so chest and hips rock against each other.
 */
export function walk(feet: Feet, phase: number, amt: number, stepHeight = 13): Sway {
  if (amt < 0.01) return STILL;
  const sweep = STRIDE * 0.62;
  const step = (off: number): Vec => {
    const q = (((phase + off) % 1) + 1) % 1;
    if (q < 0.62) return [(sweep / 2 - (sweep * q) / 0.62) * amt, 0];
    const u = (q - 0.62) / 0.38;
    const e = u * u * (3 - 2 * u);
    return [(-sweep / 2 + sweep * e) * amt, -Math.sin(Math.PI * u) * stepHeight * amt];
  };
  feet.hind.near = add(feet.hind.near, step(0));
  feet.fore.near = add(feet.fore.near, step(0.25));
  feet.hind.far = add(feet.hind.far, step(0.5));
  feet.fore.far = add(feet.fore.far, step(0.75));
  const ride = (off: number) => Math.cos(2 * Math.PI * 2 * (phase + off - 0.31));
  return { chestUp: 2.4 * amt * ride(0.25), hipsUp: 2.8 * amt * ride(0), tail: 4 * amt * Math.sin(2 * Math.PI * phase), head: 0.7 };
}

/**
 * Solve her rig for a pose. `feet` are where each foot stands (her own space), `gaze` turns her
 * head (degrees), `paws` are the forelegs' folded-pose offsets (kneading), `t` is time (seconds).
 */
export function solve(p: Pose, feet: Feet, gaze: number, t: number, paws = [0, 0, 0], sway: Sway = STILL): Solved {
  const spine = spineOf(p, t, sway);
  const hips = endM(spine, spine.hips);
  const chest = endM(spine, spine.chest);
  const chestTurn = p.pitch + spine.chest.turn;
  const hipsTurn = p.pitch + spine.hips.turn;
  // the head: up off her chest when she stands, held steady against the walk's bob
  const headWorld = p.pitch * 0.3 + p.headTurn + gaze;
  const lift: Vec = [5 * p.neck, -20 * p.neck + sway.chestUp * sway.head];
  const head = mul(T(lift[0], lift[1]), mul(chest, about(NECK, headWorld - chestTurn)));
  const earTurn = (side: 'back' | 'front') => (p.ears > 0 ? -34 * p.ears : 10 * p.ears) * (side === 'back' ? 1.15 : 1);
  const ears = { back: earTurn('back'), front: earTurn('front') };
  const tailRel = p.tail + p.tailWave * Math.sin(t * 1.9) + sway.tail + (p.pitch < -20 ? 10 : 0);
  const tail = mul(hips, about(TAIL_BASE, tailRel));

  const fore = {} as Solved['fore'];
  for (const side of ['near', 'far'] as const) {
    const toe = feet.fore[side];
    let root = foreRoot(p, chest, side);
    // the shoulder blade slides with the stride: forward as the paw reaches, back as it pushes
    root = add(root, [Math.max(-6, Math.min(6, (toe[0] - root[0] - 12) * 0.14)) * p.stand, 0]);
    const [a, b, c] = FORE_LENS[side];
    // the painted folds, lerped the short way at each joint (the elbows close, never open)
    const restL = toLocal(FORE_REST[side]);
    const foldL = toLocal(FORE_FOLD[side]);
    const k = side === 'near' ? 1 : -1;
    const fk = restL.map((r, i) => lerpAngle(r, foldL[i], p.loaf) + paws[i] * k);
    fk[0] += chestTurn;
    // on its feet: the paw flat-ish and forward, the wrist above it, two bones to the wrist
    const pawAngle = 14;
    const wrist = sub(toe, rot([c, 0], pawAngle));
    const [u, f] = ik(root, wrist, a, b, 1);
    const ikL = toLocal([u, f, pawAngle]);
    const l = fk.map((v, i) => lerpAngle(v, ikL[i], p.stand));
    fore[side] = { root, angles: toWorld(l) };
  }

  const hind = {} as Solved['hind'];
  for (const side of ['near', 'far'] as const) {
    const H = HIND[side];
    const root = apply(hips, H.hip);
    const [a, b, c] = H.lens;
    // the paw stands on `toe`; its heel (where the hock meets it) is just behind and above
    const toe = feet.hind[side];
    const heel: Vec = add(toe, [-H.paw * 0.55, -H.paw * 0.55]);
    // digitigrade: the hock rises steeply from the heel, the knee bends forward; sitting, the hock lies flat
    const hockAngle = mixN(72, 8, p.sitHind);
    const hock = sub(heel, rot([c, 0], hockAngle));
    const [u, f] = ik(root, hock, a, b, -1);
    // lying, the thigh is the painted haunch and the rest of the leg is folded away under it
    // sitting, that haunch swings forward to lie along the floor, its folded foot at the front
    const thigh0 = mixN(THIGH_DRAWN[side] + hipsTurn, SIT_THIGH, p.sitHind);
    const folded = [thigh0, thigh0 + 150, thigh0 + 20];
    const out = p.hind;
    const l = toLocal(folded).map((v, i) => lerpAngle(v, toLocal([u, f, hockAngle])[i], out));
    const angles = toWorld(l);
    const end = add(add(add(root, rot([a, 0], angles[0])), rot([b, 0], angles[1])), rot([c, 0], angles[2]));
    // the paw sits where the leg ends, level (tipping a little as it lifts)
    const pawAt = add(end, [H.paw * 0.55, H.paw * 0.55]);
    hind[side] = { root, angles, toe: pawAt, pawTilt: Math.max(-14, Math.min(14, (ANCHOR[1] - toe[1]) * 0.5)) };
  }
  return { spine, hips, chest, head, ears, tail, fore, hind };
}

/** Where her toe tip is for solved foreleg angles (her own space). */
export const foreTip = (s: Solved, side: 'near' | 'far') => {
  const { root, angles } = s.fore[side];
  const [a, b, c] = FORE_LENS[side];
  return add(add(add(root, rot([a, 0], angles[0])), rot([b, 0], angles[1])), rot([c, 0], angles[2]));
};
export const pointOnBody = (s: Solved, p: Vec) => apply(spineAt(s.spine, p[0]), p);
export const pointOnHead = (s: Solved, p: Vec) => apply(s.head, p);
export const HEAD_CENTRE: Vec = [472, 272];

const drawSprite = (ctx: CanvasRenderingContext2D, s: Sprite, alpha = 1) => {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(s.img, s.x, s.y, s.w, s.h);
  ctx.globalAlpha = 1;
};
const withM = (ctx: CanvasRenderingContext2D, m: M, fn: () => void) => {
  ctx.save();
  ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  fn();
  ctx.restore();
};
/** A painting that runs along her back, drawn in slices that each follow her spine where they are. */
function drawAlongSpine(ctx: CanvasRenderingContext2D, s: Spine, sp: Sprite, alpha = 1) {
  if (alpha <= 0.01) return;
  const bent = Math.abs(s.hips.turn - s.chest.turn) + Math.abs(s.hips.dx - s.chest.dx) + Math.abs(s.hips.dy - s.chest.dy);
  if (bent < 0.05) return withM(ctx, spineAt(s, SPINE[0]), () => drawSprite(ctx, sp, alpha));
  const img = sp.img as HTMLCanvasElement;
  const k = img.width / sp.w;
  const n = 22;
  const x0 = Math.max(sp.x, SEAM[0] - 30);
  const x1 = Math.min(sp.x + sp.w, SEAM[1] + 30);
  ctx.globalAlpha = alpha;
  // behind and ahead of the bend: one piece each
  withM(ctx, spineAt(s, sp.x), () => ctx.drawImage(img, 0, 0, (x0 - sp.x) * k + 1, img.height, sp.x, sp.y, x0 - sp.x + 1 / k, sp.h));
  withM(ctx, spineAt(s, sp.x + sp.w), () => ctx.drawImage(img, (x1 - sp.x) * k, 0, (sp.x + sp.w - x1) * k, img.height, x1, sp.y, sp.x + sp.w - x1, sp.h));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    // each slice reaches well into its neighbours, so their soft edges are always covered by fur
    const o = Math.min(4, a - sp.x, sp.x + sp.w - a - w);
    withM(ctx, spineAt(s, a + w / 2), () => ctx.drawImage(img, (a - o - sp.x) * k, 0, (w + 2 * o) * k, img.height, a - o, sp.y, w + 2 * o, sp.h));
  }
  ctx.globalAlpha = 1;
}
/**
 * Which way she faces, and how far through a turn she is. `k` runs from 1 (facing right) through 0
 * to -1 (left); `head` is the way her head faces, which turns first. Mid-turn only her torso
 * foreshortens (it's what swings round); head, legs, paws and tail keep their true size and are
 * placed where the turn puts them, so she never squashes.
 */
export type View = { k: number; head: 1 | -1 };
export const RIGHT: View = { k: 1, head: 1 };
/** Where a point of her own space is seen, mid-turn (x only: she turns about her middle). */
export const viewX = (v: View, x: number) => ANCHOR[0] + (v.k < 0 ? -1 : 1) * Math.max(0.35, Math.abs(v.k)) * (x - ANCHOR[0]);
/** A rigid piece placed by the turn: its `pivot` goes where the turn puts it, the piece itself only mirrors. */
const placed = (v: View, m: M, pivot: Vec, sign: number): M => {
  const P = apply(m, pivot);
  return mul(T(viewX(v, P[0]), P[1]), mul([sign, 0, 0, 1, 0, 0], mul(T(-P[0], -P[1]), m)));
};
function drawChain(ctx: CanvasRenderingContext2D, v: View, bones: Bone[], root: Vec, angles: number[], lens: number[], alpha: number, extra?: (i: number) => void) {
  const sign = v.k < 0 ? -1 : 1;
  let at = root;
  bones.forEach((bone, i) => {
    const next = add(at, rot([lens[i], 0], angles[i]));
    const a: Vec = [viewX(v, at[0]), at[1]];
    const b: Vec = [viewX(v, next[0]), next[1]];
    const ang = angleOf(sub(b, a));
    ctx.save();
    ctx.translate(a[0], a[1]);
    if (sign < 0) {
      ctx.scale(-1, 1);
      ctx.rotate((180 - ang - bone.angle0) * D);
    } else ctx.rotate((ang - bone.angle0) * D);
    ctx.translate(-bone.pivot[0], -bone.pivot[1]);
    drawSprite(ctx, bone.sprite, alpha);
    extra?.(i);
    ctx.restore();
    at = next;
  });
}
/** A flat piece standing at `at` (a paw), mirrored with her and tipped by `tilt` degrees. */
function drawAt(ctx: CanvasRenderingContext2D, v: View, sp: Sprite, at: Vec, tilt: number, alpha: number) {
  ctx.save();
  ctx.translate(viewX(v, at[0]), at[1]);
  ctx.scale(v.k < 0 ? -1 : 1, 1);
  ctx.rotate(-tilt * D);
  drawSprite(ctx, sp, alpha);
  ctx.restore();
}
function drawHind(ctx: CanvasRenderingContext2D, v: View, art: CatArt, p: Pose, s: Solved, side: 'near' | 'far') {
  const a = art.hind[side];
  const h = s.hind[side];
  const out = p.hind;
  // the thigh (her haunch) always; the rest of the leg as it unfolds; the painted toes as it folds
  drawChain(ctx, v, [a.thigh], h.root, h.angles, HIND[side].lens, 1, () => drawSprite(ctx, a.toes, (1 - Math.min(1, out * 2.5)) * (1 - p.sitHind)));
  // sitting, her back paw rests flat on the floor under the end of the haunch
  if (p.sitHind > 0.01 && out < 0.5) {
    const knee = add(h.root, rot([HIND[side].lens[0], 0], h.angles[0]));
    drawAt(ctx, v, a.paw, [knee[0] + (side === 'near' ? 8 : 2), Math.max(knee[1] + 6, ANCHOR[1] - 1)], 0, p.sitHind * (1 - out * 2));
  }
  if (out < 0.02) return;
  const alpha = Math.min(1, out * 1.6);
  const knee = add(h.root, rot([HIND[side].lens[0], 0], h.angles[0]));
  drawChain(ctx, v, [a.shin, a.hock], knee, h.angles.slice(1), HIND[side].lens.slice(1), alpha);
  drawAt(ctx, v, a.paw, h.toe, h.pawTilt, alpha);
}

/** Draw her, in her own space (the caller has placed it in the room, unflipped: `view` turns her). */
export function drawCat(ctx: CanvasRenderingContext2D, art: CatArt, p: Pose, s: Solved, gazeEyes: Vec, t: number, view: View = RIGHT) {
  const sign = view.k < 0 ? -1 : 1;
  const legsOut = 1 - p.loaf;
  const foreAlpha = Math.min(1, legsOut * 1.4);
  drawChain(ctx, view, art.fore.far, s.fore.far.root, s.fore.far.angles, FORE_LENS.far, foreAlpha);
  drawHind(ctx, view, art, p, s, 'far');
  withM(ctx, placed(view, s.tail, TAIL_BASE, sign), () => drawSprite(ctx, art.tail));
  // the torso is what foreshortens as she turns
  ctx.save();
  ctx.translate(ANCHOR[0], 0);
  ctx.scale(sign * Math.max(0.35, Math.abs(view.k)), 1);
  ctx.translate(-ANCHOR[0], 0);
  drawAlongSpine(ctx, s.spine, art.torso);
  drawAlongSpine(ctx, s.spine, art.loaf, p.loaf);
  ctx.restore();
  drawHind(ctx, view, art, p, s, 'near');
  const head = placed(view, s.head, NECK, view.head);
  withM(ctx, mul(head, about(EAR.back, s.ears.back)), () => drawSprite(ctx, art.ears.back));
  withM(ctx, mul(head, about(EAR.front, s.ears.front)), () => drawSprite(ctx, art.ears.front));
  withM(ctx, head, () => {
    drawSprite(ctx, art.head);
    const open = p.open * (1 - p.happy);
    if (open > 0.01) {
      // eyes blink about their middle; pupils follow the gaze
      ctx.save();
      ctx.translate(471, 272);
      ctx.scale(1, Math.max(0.08, p.blink));
      ctx.translate(-471, -272);
      drawSprite(ctx, art.eyes, open);
      ctx.save();
      ctx.translate(gazeEyes[0], gazeEyes[1]);
      ctx.translate(472, 277);
      ctx.scale(p.pupil, p.pupil);
      ctx.translate(-472, -277);
      drawSprite(ctx, art.pupils, open);
      ctx.restore();
      ctx.restore();
    }
    drawSprite(ctx, art.happy, p.happy * p.open);
    drawSprite(ctx, art.sleep, p.sleep);
    if (p.zs > 0.01) {
      ctx.fillStyle = '#553628';
      const rise = (t * 0.45) % 1;
      [
        [562, 251, 22],
        [589, 232, 27],
        [620, 210, 33],
      ].forEach(([x, y, size], i) => {
        const a = Math.max(0, Math.sin(Math.PI * ((rise + i * 0.18) % 1)));
        ctx.globalAlpha = p.zs * a;
        ctx.font = `${size}px Fraunces_400Regular, Georgia, serif`;
        // the z's read the right way round whichever way she faces
        ctx.save();
        ctx.translate(x, y - 6 * ((rise + i * 0.18) % 1));
        ctx.scale(view.head, 1);
        ctx.fillText('z', 0, 0);
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }
  });
  drawChain(ctx, view, art.fore.near, s.fore.near.root, s.fore.near.angles, FORE_LENS.near, foreAlpha, (i) => {
    // the pads show on a paw she's standing on or reaching with, not on one folded under her
    if (i === 2) drawSprite(ctx, art.pads, 0.85 * (1 - p.loaf));
  });
}

/**
 * Just her forepaws and forearms: drawn again over whatever her paws rest on the edge of (the box's
 * front), so they hang over it while the rest of her is behind it.
 */
export function drawForepaws(ctx: CanvasRenderingContext2D, art: CatArt, p: Pose, s: Solved, view: View = RIGHT) {
  for (const side of ['far', 'near'] as const) {
    const { root, angles } = s.fore[side];
    const elbow = add(root, rot([FORE_LENS[side][0], 0], angles[0]));
    drawChain(ctx, view, art.fore[side].slice(1), elbow, angles.slice(1), FORE_LENS[side].slice(1), 1, (i) => {
      if (side === 'near' && i === 1) drawSprite(ctx, art.pads, 0.85 * (1 - p.loaf));
    });
  }
}

/** Her outline's corners in her own space, for the hit area a hand or a keyboard uses. */
export function bounds(s: Solved): [number, number, number, number] {
  const pts = [
    apply(s.hips, [236, 196]),
    apply(s.chest, [520, 196]),
    apply(s.hips, [236, 300]),
    apply(s.chest, [520, 340]),
    apply(s.head, [414, 186]),
    apply(s.head, [534, 330]),
  ];
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Her whole silhouette's left and right, in her own space: the outline plus her tail (for keeping all of her in view). */
export function extent(s: Solved): [number, number] {
  const [x0, , x1] = bounds(s);
  const tail = [apply(s.tail, [196, 150]), apply(s.tail, [206, 120]), apply(s.tail, [258, 112]), apply(s.tail, [240, 214])].map((q) => q[0]);
  return [Math.min(x0, ...tail) - 8, Math.max(x1, ...tail) + 8];
}
