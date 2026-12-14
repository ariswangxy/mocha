/**
 * EXPERIMENT (the kitten lab, unified engine): Mocha as a character in the room's own world.
 *
 * Her pieces are the landing page's own painting (the <Kitten/> SVG, its filters and all),
 * rasterized once into bitmaps, so the gouache is identical and never repainted. Hind legs are
 * painted the same way the forelegs are (capsules through kt-fur), so she can stand and walk.
 *
 * The rig is solved every frame in her own space (the drawing's units, origin on the ground under
 * her belly) and placed in the room's board space by her position, so everything she touches is
 * in the same coordinates as she is:
 *   body   one rigid piece, raised (`lift`) and pitched (`pitch`) about the middle of her belly
 *   head   on the neck, turned toward what she looks at
 *   legs   two-bone IK to a foot target each: on the ground under her (stepping with a gait whose
 *          phase is the distance she's travelled, so a planted foot never slides), on a toy, or
 *          reaching; blended with the painted folded pose (`stand` 0) she lies in
 *   tail   from the base of her spine
 */
import { LEGS } from '@/components/landing/roomArt.web';

export type Vec = [number, number];
export type Sprite = { img: CanvasImageSource; x: number; y: number; w: number; h: number };
/** A limb piece: its bitmap, the joint it hangs from, and the angle its bone is painted at. */
export type Bone = { sprite: Sprite; pivot: Vec; angle0: number };
export type CatArt = {
  body: Sprite;
  loaf: Sprite;
  tail: Sprite;
  head: Sprite;
  eyes: Sprite;
  pupils: Sprite;
  happy: Sprite;
  sleep: Sprite;
  fore: Record<'near' | 'far', [Bone, Bone, Bone]>;
  pads: Sprite;
  hind: Record<'near' | 'far', [Bone, Bone, Bone]>;
};

const D = Math.PI / 180;
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
const lerpAngle = (a: number, b: number, t: number) => a + wrap(b - a) * t;
const rot = (v: Vec, deg: number): Vec => {
  const c = Math.cos(deg * D);
  const s = Math.sin(deg * D);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const len = (v: Vec) => Math.hypot(v[0], v[1]);
const angleOf = (v: Vec) => Math.atan2(v[1], v[0]) / D;

/** Her own space: the drawing's units; the origin is the ground under the middle of her belly. */
export const ANCHOR: Vec = [375, 335];
/** What her body pitches and lifts about. */
const PIVOT: Vec = [375, 330];
const NECK: Vec = [446, 300];
const TAIL_BASE: Vec = [244, 214];
/** Hips, on the painted haunch (the near one forward, the far one a little behind and above). */
const HIPS = { near: [300, 250] as Vec, far: [286, 244] as Vec };
/** Hind leg proportions: thigh, shin, foot (hock to toe), and their widths. */
export const HIND = { near: { lens: [42, 44, 30], widths: [34, 21, 17] }, far: { lens: [40, 42, 28], widths: [28, 17, 14] } };
const FORE_LENS = {
  near: [len(sub(LEGS.near.E, LEGS.near.S)), len(sub(LEGS.near.W, LEGS.near.E)), len(sub(LEGS.near.T, LEGS.near.W))],
  far: [len(sub(LEGS.far.E, LEGS.far.S)), len(sub(LEGS.far.W, LEGS.far.E)), len(sub(LEGS.far.T, LEGS.far.W))],
};
// The painted folds she lies in (world angles in her body's frame, degrees): forelegs along the
// cushion, or tucked under her as a loaf.
const FORE_REST = { near: LEGS.near.drawn.map((d, i) => d + LEGS.near.turn[i]), far: LEGS.far.drawn.map((d, i) => d + LEGS.far.turn[i]) };
const FORE_FOLD = { near: [22, 188, 168], far: [28, 192, 172] };
/** Joint angles as the upper bone's angle, then each bone relative to the one before. */
const toLocal = (w: number[]) => [w[0], wrap(w[1] - w[0]), wrap(w[2] - w[1])];
const toWorld = (l: number[]) => [l[0], l[0] + l[1], l[0] + l[1] + l[2]];

/** Everything about how she holds herself. Tweened (GSAP) and read every frame. */
export type Pose = {
  lift: number; // body raised off the ground (drawing units)
  pitch: number; // body pitch, degrees; negative lifts her chest (her painting is a forward crouch)
  stand: number; // 0: forelegs in their painted fold; 1: on their feet (IK)
  loaf: number; // 0..1: forelegs tucked away under her, the loaf belly shown
  hind: number; // 0..1: hind legs out (lying, they're folded into the painted haunch)
  reach: number; // 0..1: forelegs reaching for `reachAt`
  headTurn: number; // degrees, on top of the gaze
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

export const POSTURES = {
  sleep: { lift: 0, pitch: -12, stand: 0, loaf: 1, hind: 0, reach: 0, headTurn: 9, tail: -26, tailWave: 2, open: 0, happy: 0, sleep: 1, zs: 1, wiggle: 0, knead: 0 },
  lie: { lift: 0, pitch: 0, stand: 0, loaf: 0, hind: 0, reach: 0, headTurn: 0, tail: 0, tailWave: 5, open: 1, happy: 0, sleep: 0, zs: 0, wiggle: 0 },
  stand: { lift: 50, pitch: -12, stand: 1, loaf: 0, hind: 1, reach: 0, headTurn: 0, tail: 8, tailWave: 6, open: 1, sleep: 0, zs: 0, wiggle: 0, knead: 0 },
  stalk: { lift: 22, pitch: 3, stand: 1, loaf: 0, hind: 1, reach: 0, headTurn: 6, tail: -18, tailWave: 3, open: 1, sleep: 0, zs: 0, knead: 0 },
  crouch: { lift: 12, pitch: 7, stand: 1, loaf: 0, hind: 1, reach: 0, headTurn: 8, tail: -22, tailWave: 1, open: 1, sleep: 0, zs: 0, knead: 0 },
  air: { lift: 44, pitch: -8, stand: 1, loaf: 0, hind: 1, reach: 1, headTurn: -2, tail: -30, tailWave: 0, open: 1, sleep: 0, zs: 0, wiggle: 0, knead: 0 },
  sit: { lift: 46, pitch: -46, stand: 1, loaf: 0, hind: 0, reach: 0, headTurn: 0, tail: 30, tailWave: 4, open: 1, sleep: 0, zs: 0, wiggle: 0, knead: 0 },
  // in the box: sat low, her tail tucked down inside it rather than curled up past its side
  boxSit: { lift: 46, pitch: -46, stand: 1, loaf: 0, hind: 0, reach: 0, headTurn: 0, tail: 90, tailWave: 3, open: 1, sleep: 0, zs: 0, wiggle: 0, knead: 0 },
} satisfies Record<string, Partial<Pose>>;

export const restingPose = (): Pose => ({ ...POSTURES.sleep, blink: 1, pupil: 1, happy: 0, knead: 0 });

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
type M = [number, number, number, number, number, number];
const mul = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const T = (x: number, y: number): M => [1, 0, 0, 1, x, y];
const R = (deg: number): M => {
  const c = Math.cos(deg * D);
  const s = Math.sin(deg * D);
  return [c, s, -s, c, 0, 0];
};
const about = (p: Vec, deg: number): M => mul(T(p[0], p[1]), mul(R(deg), T(-p[0], -p[1])));
const apply = (m: M, p: Vec): Vec => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];

export type Feet = { fore: Record<'near' | 'far', Vec>; hind: Record<'near' | 'far', Vec> };
export type Solved = {
  body: M;
  head: M;
  tail: M;
  fore: Record<'near' | 'far', { root: Vec; angles: number[] }>;
  hind: Record<'near' | 'far', { root: Vec; angles: number[] }>;
};

/** Where her body puts a point of its painting, in her own space. */
export const bodyMatrix = (p: Pose, t: number): M => {
  const wig = p.wiggle * Math.sin(t * 34) * 2.6;
  return mul(T(wig * 1.6, -p.lift), about(PIVOT, p.pitch + wig));
};

/** Ground under her shoulders and hips at rest, in her own space, for a pose. */
export function neutralFeet(p: Pose, t: number): Feet {
  const m = bodyMatrix(p, t);
  const g = ANCHOR[1];
  const s = (side: 'near' | 'far') => apply(m, LEGS[side].S);
  const h = (side: 'near' | 'far') => apply(m, HIPS[side]);
  return {
    fore: { near: [s('near')[0] + 16, g], far: [s('far')[0] + 4, g] },
    hind: { near: [h('near')[0] + 14, g], far: [h('far')[0] + 2, g] },
  };
}

/**
 * Solve her rig for a pose. `feet` are where each toe goes (her own space), `gaze` turns her
 * head (degrees), `paws` are the forelegs' folded-pose offsets (kneading), `t` is time (seconds).
 */
export function solve(p: Pose, feet: Feet, gaze: number, t: number, paws = [0, 0, 0]): Solved {
  const body = bodyMatrix(p, t);
  const headWorld = p.pitch * 0.3 + p.headTurn + gaze;
  const head = mul(body, about(NECK, headWorld - p.pitch));
  const tailRel = p.tail + p.tailWave * Math.sin(t * 1.9) + (p.pitch < -20 ? 10 : 0);
  const tail = mul(body, about(TAIL_BASE, tailRel));
  const fore = {} as Solved['fore'];
  for (const side of ['near', 'far'] as const) {
    const root = apply(body, LEGS[side].S);
    const [a, b, c] = FORE_LENS[side];
    // the painted folds, lerped the short way at each joint (the elbows close, never open)
    const restL = toLocal(FORE_REST[side]);
    const foldL = toLocal(FORE_FOLD[side]);
    const k = side === 'near' ? 1 : -1;
    const fk = restL.map((r, i) => lerpAngle(r, foldL[i], p.loaf) + paws[i] * k);
    fk[0] += p.pitch;
    // on its feet: the paw flat-ish and forward, the wrist above it, two bones to the wrist
    const toe = feet.fore[side];
    const pawAngle = 18;
    const wrist = sub(toe, rot([c, 0], pawAngle));
    const [u, f] = ik(root, wrist, a, b, 1);
    const ikL = toLocal([u, f, pawAngle]);
    const l = fk.map((v, i) => lerpAngle(v, ikL[i], p.stand));
    fore[side] = { root, angles: toWorld(l) };
  }
  const hind = {} as Solved['hind'];
  for (const side of ['near', 'far'] as const) {
    const root = apply(body, HIPS[side]);
    const [a, b, c] = HIND[side].lens;
    const toe = feet.hind[side];
    // digitigrade: the foot rises steeply from the toe to the hock, the knee bends forward
    const footAngle = 66;
    const hock = sub(toe, rot([c, 0], footAngle));
    const [u, f] = ik(root, hock, a, b, -1);
    // folded (lying): tucked forward under the haunch
    const folded = [p.pitch + 160, p.pitch + 20, p.pitch + 96];
    const l = toLocal(folded).map((v, i) => lerpAngle(v, toLocal([u, f, footAngle])[i], Math.max(p.hind, p.stand)));
    hind[side] = { root, angles: toWorld(l) };
  }
  return { body, head, tail, fore, hind };
}

/** Where her toe tip is for solved foreleg angles (her own space). */
export const foreTip = (s: Solved, side: 'near' | 'far') => {
  const { root, angles } = s.fore[side];
  const [a, b, c] = FORE_LENS[side];
  return add(add(add(root, rot([a, 0], angles[0])), rot([b, 0], angles[1])), rot([c, 0], angles[2]));
};
export const pointOnBody = (s: Solved, p: Vec) => apply(s.body, p);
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
function drawChain(ctx: CanvasRenderingContext2D, bones: [Bone, Bone, Bone], root: Vec, angles: number[], lens: number[], alpha: number, extra?: (i: number) => void) {
  let at = root;
  bones.forEach((bone, i) => {
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.rotate((angles[i] - bone.angle0) * D);
    ctx.translate(-bone.pivot[0], -bone.pivot[1]);
    drawSprite(ctx, bone.sprite, alpha);
    extra?.(i);
    ctx.restore();
    at = add(at, rot([lens[i], 0], angles[i]));
  });
}

/** Draw her, in her own space (the caller has placed it in the room). */
export function drawCat(ctx: CanvasRenderingContext2D, art: CatArt, p: Pose, s: Solved, gazeEyes: Vec, t: number) {
  const legsOut = 1 - p.loaf;
  const foreAlpha = Math.min(1, legsOut * 1.4);
  const hindAlpha = Math.max(p.hind, 0);
  drawChain(ctx, art.fore.far, s.fore.far.root, s.fore.far.angles, FORE_LENS.far, foreAlpha);
  drawChain(ctx, art.hind.far, s.hind.far.root, s.hind.far.angles, HIND.far.lens, hindAlpha);
  withM(ctx, s.tail, () => drawSprite(ctx, art.tail));
  withM(ctx, s.body, () => {
    drawSprite(ctx, art.body);
    drawSprite(ctx, art.loaf, p.loaf);
  });
  withM(ctx, s.head, () => {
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
        ctx.fillText('z', x, y - 6 * ((rise + i * 0.18) % 1));
      });
      ctx.globalAlpha = 1;
    }
  });
  drawChain(ctx, art.hind.near, s.hind.near.root, s.hind.near.angles, HIND.near.lens, hindAlpha);
  drawChain(ctx, art.fore.near, s.fore.near.root, s.fore.near.angles, FORE_LENS.near, foreAlpha, (i) => {
    // the pads show on a paw she's standing on or reaching with, not on one folded under her
    if (i === 2) drawSprite(ctx, art.pads, 0.85 * (1 - p.loaf));
  });
}

/** Her outline's corners in her own space, for the hit area a hand or a keyboard uses. */
export function bounds(s: Solved): [number, number, number, number] {
  const pts = [
    apply(s.body, [236, 196]),
    apply(s.body, [520, 196]),
    apply(s.body, [236, 340]),
    apply(s.body, [520, 340]),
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
