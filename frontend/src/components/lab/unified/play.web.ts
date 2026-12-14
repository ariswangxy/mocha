/**
 * EXPERIMENT (the kitten lab, unified engine): the room as one world. Not used by the landing page.
 *
 * One canvas, inside the room's board (so the camera that scales the room scales it too), draws
 * everything that moves: Mocha, her toys and the box's front, sorted by where each stands on the
 * floor. Her body is solved every frame against the things around her (cat.ts): her feet step on
 * the floor, her paw lands on and presses the toy itself, her head turns to what she's watching,
 * and the box's front hides what's inside it.
 *
 * The page's buttons stay, unseen, as what hands and keyboards use: GSAP still drags the toys and
 * slides the mug exactly as on the landing page (play.web.ts), and the canvas reads their positions
 * every frame. Her own button follows her outline.
 *
 * She moves by steering (walking, creeping) and by jumps planned from where she is to where she's
 * going: crouch for longer the farther it is, an arc over whatever's between, a landing absorbed in
 * her legs. Every plan starts from her current position and pose, so anything can interrupt it.
 */
import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { FLOOR, KITTEN, SILL } from '@/components/landing/roomArt.web';
import type { RoomRefs } from '@/components/landing/play.web';
import { ANCHOR, HEAD_CENTRE, POSTURES, STRIDE, bodyMatrix, bounds as outline, drawCat, drawForepaws, extent, foreTip, neutralFeet, pointOnHead, restingPose, solve, walk, type CatArt, type View, type Feet, type Pose, type Sprite, type Vec } from './cat';
import { catArt, layerArt } from './art';
import { startGallery } from './gallery';

gsap.registerPlugin(Draggable, InertiaPlugin);

export type UnifiedEvent = { phase: 'art-ready' | 'error'; at: number; ms?: number; message?: string };

type Pt = { x: number; y: number };
type Mode = 'sleep' | 'home' | 'floor' | 'stalk' | 'busy' | 'box';
const SK = KITTEN.s;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Her place on the cushion: the drawing's ground point, on the board. She's 78 above the floor's plane. */
const HOME = { x: KITTEN.left + (ANCHOR[0] - KITTEN.vb.x) * SK, gy: 736, z: 0 };
HOME.z = HOME.gy - (KITTEN.top + (ANCHOR[1] - KITTEN.vb.y) * SK);
/** The box: its front's top edge, its middle, the floor inside it, and its front's place in depth. */
const BOX = { rim: 620, x: 262, inside: 726, front: 742 };
const NAP_AFTER = 20000;
const NAP_AFTER_NIGHT = 7000;

export function startRoom(r: RoomRefs): () => void {
  const { stage, world, backdrop, kitten, mouse, yarn, wand, mug, box, narrow, calm, night } = r;
  const floor = narrow ? FLOOR.narrow : FLOOR.wide;
  const canvas = world.querySelector('canvas.room-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const still = kitten.querySelector('svg') as SVGSVGElement;
  const defs = backdrop.querySelector('defs')!.outerHTML;
  // the lab's pose gallery (/lab?view=unified&poses=1) instead of the room
  if (new URLSearchParams(window.location.search).has('poses')) return startGallery(still, defs);
  const branch = backdrop.querySelector('.room-branch') as SVGGElement;
  const yarnBody = yarn.querySelector('.toy-body') as SVGGElement;
  const tuft = wand?.querySelector('.wand-tuft') as SVGGElement | undefined;
  const report = (e: UnifiedEvent) => stage.dispatchEvent(new CustomEvent('unified-kitten', { detail: e, bubbles: true }));
  // What the canvas covers: everywhere she, her toys and the box can be.
  const region = narrow ? { x: 600, y: 360, w: 680, h: 450 } : { x: 0, y: 360, w: 1600, h: 540 };
  Object.assign(canvas.style, { left: `${region.x}px`, top: `${region.y}px`, width: `${region.w}px`, height: `${region.h}px` });

  // ---------- the canvas follows the camera ----------
  let px = 1; // canvas pixels per board unit
  const fit = () => {
    const cam = world.getBoundingClientRect().width / 1600;
    px = cam * Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(region.w * px);
    canvas.height = Math.round(region.h * px);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(stage);

  // ---------- her ----------
  const pose: Pose = restingPose();
  const pos = { x: HOME.x, gy: HOME.gy, z: HOME.z };
  let depth = HOME.gy;
  let facing: 1 | -1 = 1;
  const face = { s: 1 };
  let mode: Mode = 'sleep';
  let art: CatArt | null = null;
  const vel = { x: 0, y: 0 };
  let travelled = 0;
  let gaitAmt = 0;
  let goal: { x: number; gy: number; speed: number; done: () => void } | null = null;
  /** A paw on something: `active` blends her near forepaw onto it, `press` lifts and presses. */
  const hold = { el: null as HTMLElement | null, active: 0, press: 0 };
  let reachFor: (() => Pt | null) | null = null;
  let inBox = false;
  /** Her forepaws up on an edge (the box's rim): `at` is the spot on the board, `amt` how far they're on it. */
  const perch = { amt: 0, at: null as (() => Pt) | null };
  /** Her ears' own response to the room, on top of the posture's: pricked at what moves, flat when startled. */
  const ear = { bias: 0, flatUntil: 0 };
  /** The sequence that's getting her down to stalk a toy: she tracks it as soon as her feet are on the floor. */
  let stalkEntry = -1;
  const look = { gaze: 0, ex: 0, ey: 0 };
  let solved = solve(pose, neutralFeet(pose, 0), 0, 0);

  /** Mid-turn: her head comes round first, then her body (cat.ts View). */
  const view = (): View => ({ k: face.s, head: Math.abs(face.s) < 0.6 || Math.sign(face.s) === facing ? facing : face.s < 0 ? -1 : 1 });
  const fsx = () => (face.s < 0 ? -1 : 1) * Math.max(0.35, Math.abs(face.s));
  const screenY = () => pos.gy - pos.z;
  const toChar = (w: Pt): Vec => [ANCHOR[0] + (w.x - pos.x) / (fsx() * SK), ANCHOR[1] + (w.y - screenY()) / SK];
  const toWorld = (c: Vec): Pt => ({ x: pos.x + fsx() * SK * (c[0] - ANCHOR[0]), y: screenY() + SK * (c[1] - ANCHOR[1]) });

  // ---------- the room's things ----------
  const now = () => performance.now();
  const at = (el: HTMLElement) => ({ x: el.offsetLeft + (gsap.getProperty(el, 'x') as number), y: el.offsetTop + (gsap.getProperty(el, 'y') as number) });
  const centre = (el: HTMLElement): Pt => {
    const p = at(el);
    return { x: p.x + el.offsetWidth / 2, y: p.y + el.offsetHeight / 2 };
  };
  /** Where a toy sits on the floor (its depth), and the top of it a paw lands on. */
  const groundOf = (el: HTMLElement) => at(el).y + el.offsetHeight * (el === mouse ? 0.86 : el === wand ? 0.85 : 0.9);
  const contactOf = (el: HTMLElement): Pt => {
    if (el === wand && tuft) {
      const p = at(el);
      const s = el.offsetWidth / 450;
      return { x: p.x + (585 - 190) * s, y: p.y + (815 - 760) * s };
    }
    const c = centre(el);
    return { x: c.x, y: at(el).y + el.offsetHeight * 0.35 };
  };
  const toBoard = (cx: number, cy: number): Pt => {
    const b = world.getBoundingClientRect();
    const s = b.width / 1600;
    return { x: (cx - b.left) / s, y: (cy - b.top) / s };
  };
  /** How far back she stalks from a toy: a little closer on a phone, where the room is narrow. */
  const STANDOFF = narrow ? 190 : 240;
  const band = { x0: floor.x0 + 150, x1: floor.x1 - 150, y0: narrow ? 772 : 778, y1: narrow ? 800 : 846 };
  /** Where she can stand: on the floor, and far enough inside what the camera shows that all of her is seen. */
  const seen = { x0: 0, x1: 1600 };
  const frameBand = () => {
    const sr = stage.getBoundingClientRect();
    if (!sr.width) return;
    seen.x0 = toBoard(sr.left, 0).x;
    seen.x1 = toBoard(sr.right, 0).x;
  };
  /** Clamp a spot she'll stand on, facing `dir`, so the camera sees all of her: her tail reaches further behind than her head ahead. */
  const standable = (x: number, dir: 1 | -1) => {
    const [bx0, bx1] = extent(solved);
    const behind = SK * (ANCHOR[0] - bx0) + 30;
    const ahead = SK * (bx1 - ANCHOR[0]) + 30;
    const lo = Math.max(band.x0, seen.x0 + (dir > 0 ? behind : ahead));
    const hi = Math.min(band.x1, seen.x1 - (dir > 0 ? ahead : behind));
    return lo > hi ? (lo + hi) / 2 : clamp(x, lo, hi);
  };
  frameBand();
  const bandRo = new ResizeObserver(frameBand);
  bandRo.observe(stage);

  // ---------- sequences: one at a time, any of them interrupted by the next ----------
  let token = 0;
  let seq: (gsap.core.Tween | gsap.core.Timeline)[] = [];
  const begin = () => {
    token++;
    seq.forEach((t) => t.kill());
    seq = [];
    goal = null;
    reachFor = null;
    seated = false;
    return token;
  };
  const tween = (target: object, vars: gsap.TweenVars) =>
    new Promise<void>((done) => {
      seq.push(gsap.to(target, { ...vars, duration: calm ? 0 : (vars.duration ?? 0.3), onComplete: done }));
    });
  const wait = (sec: number) => new Promise<void>((done) => seq.push(gsap.delayedCall(calm ? 0 : sec, done)));
  const posture = (name: keyof typeof POSTURES, duration = 0.3, ease = 'sine.inOut') => tween(pose, { ...POSTURES[name], duration, ease });
  const walkTo = (x: number, gy: number, speed: number, nearBox = false) =>
    new Promise<void>((done) => {
      const prey = mode === 'stalk' && dragging ? contactOf(dragging).x : null;
      const arrive: 1 | -1 = (prey !== null ? prey - x : x - pos.x) >= 0 ? 1 : -1;
      const tx = standable(x, arrive);
      const ty = clamp(gy, nearBox ? BOX.front + 12 : band.y0, band.y1);
      if (calm) {
        pos.x = tx;
        pos.gy = ty;
        depth = ty;
        return done();
      }
      goal = { x: tx, gy: ty, speed, done };
    });
  const turnTo = async (dir: 1 | -1) => {
    if (facing === dir) return;
    facing = dir;
    await tween(face, { s: dir, duration: 0.34, ease: 'sine.inOut' });
  };
  /** A jump planned from where she is: crouch, arc, land. Depth changes at the top of the arc. */
  const jump = async (t: number, to: { x: number; gy: number; z: number }, opts: { reach?: () => Pt | null; flipAtPeak?: 1 | -1; land?: keyof typeof POSTURES } = {}) => {
    const fromY = screenY();
    const toY = to.gy - to.z;
    const dist = Math.hypot(to.x - pos.x, toY - fromY);
    const dir: 1 | -1 = to.x >= pos.x ? 1 : -1;
    if (!opts.flipAtPeak && Math.abs(to.x - pos.x) > 20) await turnTo(dir);
    if (t !== token) return;
    goal = null;
    // the farther, the deeper and longer the crouch
    await posture('crouch', 0.12 + Math.min(0.22, dist / 1800), 'power2.out');
    if (t !== token) return;
    if (calm) {
      Object.assign(pos, to);
      depth = to.gy;
      if (opts.flipAtPeak) {
        facing = opts.flipAtPeak;
        face.s = facing;
      }
      await posture(opts.land ?? 'stand', 0);
      return;
    }
    const dur = clamp(0.34 + dist / 1500, 0.4, 0.8);
    const peak = Math.min(fromY, toY) - clamp(40 + dist * 0.2, 60, 170);
    const air = { x: pos.x, y: fromY };
    const gy0 = pos.gy;
    reachFor = opts.reach ?? null;
    let swapped = false;
    const tl = gsap.timeline();
    seq.push(tl);
    tl.to(pose, { ...POSTURES.air, duration: dur * 0.45, ease: 'power2.out' }, 0)
      .to(air, { x: to.x, duration: dur, ease: 'power1.inOut' }, 0)
      .to(air, { keyframes: [{ y: peak, duration: dur * 0.5, ease: 'power2.out' }, { y: toY, duration: dur * 0.5, ease: 'power2.in' }] }, 0)
      .eventCallback('onUpdate', () => {
        pos.x = air.x;
        if (!swapped && tl.time() >= dur * 0.5) {
          swapped = true;
          pos.gy = to.gy;
          depth = to.gy;
          if (opts.flipAtPeak && opts.flipAtPeak !== facing) {
            facing = opts.flipAtPeak;
            face.s = facing;
          }
        }
        pos.z = (swapped ? to.gy : gy0) - air.y;
      });
    await new Promise<void>((done) => tl.eventCallback('onComplete', done));
    if (t !== token) return;
    Object.assign(pos, to);
    depth = to.gy;
    // the landing goes into her legs
    await posture('crouch', 0.09, 'power2.out');
    if (t !== token) return;
    reachFor = null;
    await posture(opts.land ?? 'stand', 0.24, 'power2.out');
  };

  // ---------- her life ----------
  let lastActivity = now();
  let napSince = now();
  let floorSince = 0;
  let lastPounce = 0;
  let lastMove = 0;
  let dragging: HTMLElement | null = null;
  let rolling = false;
  let pointer: Pt | null = null;
  let pointerAt = 0;
  let focus: Pt | null = null;
  let focusAt = 0;
  let watchMug = false;
  let fallen = false;
  let pets: number[] = [];
  let typed = '';
  let wantsBox = false;
  let seated = false;
  let stretched = false;
  let lastStartle = 0;
  let sniffed: HTMLElement | null = null;
  let chased = 0;
  const squash = { mouse: 1 };
  const later: gsap.core.Tween[] = [];
  const onHome = () => Math.abs(pos.x - HOME.x) < 2 && Math.abs(pos.gy - HOME.gy) < 2 && pos.z > 10;

  const happy = (sec = 1) => {
    if (mode === 'sleep') return;
    gsap.to(pose, { happy: 1, duration: calm ? 0 : 0.14 });
    gsap.to(pose, { happy: 0, duration: calm ? 0 : 0.2, delay: sec, overwrite: false });
  };
  const nap = () => {
    if (mode !== 'home') return;
    begin();
    mode = 'sleep';
    napSince = now();
    stretched = false;
    gsap.to(pose, { ...POSTURES.sleep, duration: calm ? 0 : 1.8, ease: 'sine.inOut' });
  };
  const wake = () => {
    lastActivity = now();
    if (mode !== 'sleep') return;
    begin();
    mode = 'home';
    // out of the loaf: eyes open, paws back out along the cushion, a knead to wake up
    gsap.to(pose, { ...POSTURES.lie, duration: calm ? 0 : 0.7, ease: 'sine.inOut' });
    if (!calm) gsap.fromTo(pose, { knead: 0 }, { knead: 1, duration: 0.3, yoyo: true, repeat: 3, delay: 0.5, ease: 'sine.inOut' });
  };
  /** Off the cushion, toward where she's headed. */
  const getDown = async (t: number, toward: number | (() => number), unhurried = false) => {
    if (!onHome()) return;
    await posture('stand', 0.3);
    if (t !== token) return;
    // which way is decided as she goes, so a toy that's moved since she started is where she heads
    const dir = (typeof toward === 'function' ? toward() : toward) < pos.x ? -1 : 1;
    await jump(t, { x: standable(pos.x + dir * 170, dir), gy: narrow ? 786 : 806, z: 0 });
    if (t !== token || !unhurried || stretched || calm) return;
    // up from a nap with nowhere to rush to: the long stretch, forelegs out, rear up
    stretched = true;
    await posture('bow', 0.55, 'sine.out');
    await wait(0.55);
    if (t !== token) return;
    await posture('stand', 0.4);
  };
  const goHome = async () => {
    const t = begin();
    mode = 'busy';
    if (inBox) await leaveBoxMoves(t);
    if (t !== token) return;
    if (!onHome()) {
      await posture('stand', 0.25);
      await walkTo(HOME.x - 70, narrow ? 786 : 806, 230);
      if (t !== token) return;
      await jump(t, { ...HOME }, { land: 'lie', flipAtPeak: 1 });
      if (t !== token) return;
    }
    await turnTo(1);
    mode = 'home';
    lastActivity = now();
    landed();
  };

  /** Idle on the floor: a sniff at a toy that's right there (once), then she sits. */
  const toysOnFloor = () => [mouse, yarn, wand].filter(Boolean) as HTMLElement[];
  const nearest = (range: number, ahead = false) => {
    let best: HTMLElement | null = null;
    let bd = range;
    for (const el of toysOnFloor()) {
      const c = contactOf(el);
      const dx = c.x - pos.x;
      if (ahead && dx * facing < -30) continue;
      if (Math.abs(groundOf(el) - pos.gy) > 70) continue;
      const d = Math.abs(dx);
      if (d < bd) {
        bd = d;
        best = el;
      }
    }
    return best;
  };
  const settle = async () => {
    const t = token;
    const toy = nearest(200);
    if (toy && toy !== sniffed && !calm) {
      sniffed = toy;
      const c = contactOf(toy);
      const dir: 1 | -1 = c.x >= pos.x ? 1 : -1;
      const spot = c.x - dir * SK * 150;
      if (Math.abs(spot - pos.x) > 24) await walkTo(spot, groundOf(toy) + 8, 190);
      if (t !== token) return;
      await turnTo(dir);
      // nose down to it, ears forward, a few sniffs
      focus = c;
      focusAt = now();
      await tween(pose, { ...POSTURES.stalk, lift: 40, spine: -4, headTurn: 24, ears: -0.7, duration: 0.3 });
      for (let i = 0; i < 3; i++) {
        await tween(pose, { headTurn: 28, duration: 0.09 });
        await tween(pose, { headTurn: 22, duration: 0.09 });
      }
      if (t !== token) return;
      await wait(0.2);
    }
    if (t !== token) return;
    floorSince = now();
    await posture('sit', 0.5, 'power2.inOut');
  };

  /** Pounce on a toy: get near it if she's far, crouch and wiggle, jump, land a paw on it, pat. */
  const pounce = async (el: HTMLElement) => {
    if (mode === 'box' || inBox || (mode === 'busy' && hold.el)) return;
    const t = begin();
    lastPounce = now();
    mode = 'busy';
    wake();
    mode = 'busy';
    if (calm) {
      focus = centre(el);
      focusAt = now();
      happy(1);
      mode = onHome() ? 'home' : 'floor';
      return;
    }
    await getDown(t, () => contactOf(el).x);
    if (t !== token) return;
    let c = contactOf(el);
    const dir: 1 | -1 = c.x >= pos.x ? 1 : -1;
    // creep closer if it's out of a pounce's reach
    if (Math.abs(c.x - pos.x) > 360) {
      await posture('stalk', 0.25);
      await walkTo(c.x - dir * 260, groundOf(el) + 6, 170);
      if (t !== token) return;
    }
    await turnTo(dir);
    await tween(pose, { ...POSTURES.crouch, wiggle: 1, duration: 0.22 });
    await wait(0.32);
    await tween(pose, { wiggle: 0, duration: 0.06 });
    if (t !== token) return;
    // land so that her near paw comes down on it (the IK finishes the reach, wherever it's moved)
    c = contactOf(el);
    const sh = neutralFeet({ ...pose, ...POSTURES.stand }, 0).fore.near;
    const landX = c.x - dir * SK * (sh[0] + 64 - ANCHOR[0]);
    const landGy = clamp(groundOf(el) + 4, band.y0 - 30, band.y1 + 12);
    hold.el = el;
    await jump(t, { x: landX, gy: landGy, z: 0 }, { reach: () => contactOf(el), land: 'stalk' });
    if (t !== token) return;
    await tween(hold, { active: 1, duration: 0.08 });
    // pat pat: each press lands on it, and it answers
    for (let i = 0; i < 2; i++) {
      await tween(hold, { press: 1, duration: 0.1, ease: 'power2.out' });
      await tween(hold, { press: 0, duration: 0.08, ease: 'power2.in' });
      if (t !== token) return;
      toyFeelsPaw(el, i);
    }
    happy(1.1);
    await wait(0.3);
    await tween(hold, { active: 0, duration: 0.25 });
    hold.el = null;
    await posture('stand', 0.25);
    mode = 'floor';
    floorSince = now();
    landed();
  };
  /** What a toy does under her paw. */
  const toyFeelsPaw = (el: HTMLElement, i: number) => {
    if (el === mouse) {
      gsap.fromTo(squash, { mouse: 0.78 }, { mouse: 1, duration: 0.22, ease: 'back.out(3)' });
      if (i === 1) {
        const b = bounds(mouse);
        gsap.to(mouse, { x: clamp((gsap.getProperty(mouse, 'x') as number) + facing * 22, b.minX, b.maxX), duration: 0.35, ease: 'power2.out' });
      }
    } else if (el === yarn && i === 1) {
      bat(yarn);
    } else if (el === wand && tuft) {
      tuftSwing?.(facing * 28);
      later.push(gsap.delayedCall(0.3, () => tuftSwing?.(0)));
    }
  };
  const bat = (el: HTMLElement) => {
    const b = bounds(el);
    rolling = true;
    gsap.to(el, {
      x: clamp((gsap.getProperty(el, 'x') as number) + facing * 190, b.minX, b.maxX),
      duration: calm ? 0 : 0.9,
      ease: 'power2.out',
      onUpdate: roll,
      onComplete: () => {
        rolling = false;
        // one chase, if it stopped where she can get it
        if (chased++ < 1 && inRange(contactOf(el))) later.push(gsap.delayedCall(0.35, () => pounce(el)));
        else chased = 0;
      },
    });
  };

  // The box: walk up to it, stand up with her paws on its edge and look in, hop over the front,
  // and sit inside with her paws over the rim. Leaving, the paws come down first.
  const rimY = () => (box ? at(box).y + (BOX.rim + 2 - 600) * (box.offsetWidth / 230) : BOX.rim);
  const boxSpan = () => {
    const k = box ? box.offsetWidth / 230 : 1;
    const x = box ? at(box).x : 150;
    return { x0: x + 30 * k, x1: x + 200 * k };
  };
  /** A spot on the rim for her paws, `ahead` of her (board units, the way she faces). */
  const rimSpot = (ahead: number) => () => {
    const b = boxSpan();
    return { x: clamp(pos.x + view().head * ahead, b.x0, b.x1), y: rimY() };
  };
  const sitInBox = (dir: 1 | -1): { x: number; gy: number; z: number } => {
    const p = { ...pose, ...POSTURES.boxSit };
    const neck = bodyMatrix(p, 0);
    const n: Vec = [neck[0] * 446 + neck[2] * 300 + neck[4], neck[1] * 446 + neck[3] * 300 + neck[5]];
    const x = BOX.x - dir * SK * (n[0] - ANCHOR[0]);
    const sy = BOX.rim + 2 - SK * (n[1] - ANCHOR[1]);
    return { x, gy: BOX.inside, z: BOX.inside - sy };
  };
  const enterBox = async () => {
    if (!box || mode === 'box') return;
    const t = begin();
    mode = 'busy';
    wake();
    mode = 'busy';
    await getDown(t, BOX.x, true);
    if (t !== token) return;
    await posture('stand', 0.2);
    // up to its front, just in front of it
    await walkTo(BOX.x + 120, BOX.front + 18, 230, true);
    if (t !== token) return;
    await turnTo(-1);
    // up on her hind legs, paws on the edge, a look inside
    perch.at = rimSpot(26);
    await Promise.all([posture('peek', 0.4, 'power2.out'), tween(perch, { amt: 1, duration: 0.4, ease: 'power2.out' })]);
    if (t !== token) return;
    await tween(pose, { headTurn: 26, duration: 0.35, ease: 'sine.inOut' });
    await wait(0.45);
    if (t !== token) return;
    await tween(perch, { amt: 0, duration: 0.12 });
    inBox = true;
    // over the front and in, facing the way she went; she turns round inside it when she leaves
    await jump(t, sitInBox(-1), { land: 'boxSit' });
    if (t !== token) return;
    // paws up over the rim
    perch.at = rimSpot(34);
    await tween(perch, { amt: 1, duration: 0.3, ease: 'power2.out' });
    mode = 'box';
    seq.push(gsap.delayedCall(9, () => goHome()));
  };
  const leaveBoxMoves = async (t: number) => {
    await tween(perch, { amt: 0, duration: 0.18 });
    perch.at = null;
    if (t !== token) return;
    await jump(t, { x: BOX.x + 230, gy: 806, z: 0 });
    inBox = false;
  };

  // ---------- the toys (as play.web.ts) ----------
  const roll = () => {
    gsap.set(yarnBody, { rotation: ((gsap.getProperty(yarn, 'x') as number) / (2 * Math.PI * 32)) * 360 });
  };
  const tuftSwing = tuft ? gsap.quickTo(tuft, 'rotation', { duration: 0.5, ease: 'elastic.out(1, 0.4)' }) : null;
  let lastX = 0;
  function bounds(el: HTMLElement) {
    return {
      minX: floor.x0 - el.offsetLeft,
      maxX: floor.x1 - el.offsetLeft - el.offsetWidth,
      minY: floor.y0 - el.offsetTop - el.offsetHeight,
      maxY: floor.y1 - el.offsetTop - el.offsetHeight,
    };
  }
  const inRange = (c: Pt) => c.y > 640 && c.x > floor.x0 - 20 && c.x < floor.x1 + 40 && Math.abs(c.x - pos.x) < 900;
  const landed = () => {
    if (!wantsBox) return;
    wantsBox = false;
    enterBox();
  };
  const released = (el: HTMLElement) => {
    dragging = null;
    rolling = false;
    if (mode === 'stalk') {
      mode = 'floor';
      floorSince = now();
    }
    if (inRange(contactOf(el)) && now() - lastPounce > 700) later.push(gsap.delayedCall(calm ? 0 : 0.25, () => pounce(el)));
  };
  const toyTap = (el: HTMLElement) => {
    wake();
    if (el === mug) return fallen ? restoreMug() : dropMug();
    if (el === yarn) {
      const dir = (gsap.getProperty(yarn, 'x') as number) > 0 ? -1 : 1;
      const b = bounds(yarn);
      rolling = true;
      gsap.to(yarn, { x: clamp((gsap.getProperty(yarn, 'x') as number) + 170 * dir, b.minX, b.maxX), duration: calm ? 0 : 0.9, ease: 'power2.out', onUpdate: roll, onComplete: () => released(yarn) });
    }
    if (el === mouse) {
      const b = bounds(mouse);
      gsap.to(mouse, { x: clamp((gsap.getProperty(mouse, 'x') as number) + 70, b.minX, b.maxX), duration: calm ? 0 : 0.4, ease: 'power2.out', onComplete: () => released(mouse) });
    }
    if (el === wand) {
      dragging = wand;
      const start = gsap.getProperty(wand, 'x') as number;
      gsap
        .timeline({ onUpdate: () => (lastMove = now()), onComplete: () => released(wand) })
        .to(wand, { x: start + 50, y: -14, duration: calm ? 0 : 0.3, ease: 'sine.inOut' })
        .call(() => tuftSwing?.(-24))
        .to(wand, { x: start + 10, y: 6, duration: calm ? 0 : 0.3, ease: 'sine.inOut' })
        .call(() => tuftSwing?.(20))
        .to(wand, { x: start + 60, y: 0, duration: calm ? 0 : 0.35, ease: 'sine.inOut' })
        .call(() => tuftSwing?.(0));
    }
  };
  const drags: Draggable[] = [];
  for (const el of [mouse, yarn, wand].filter(Boolean) as HTMLElement[]) {
    const [d] = Draggable.create(el, {
      type: 'x,y',
      bounds: bounds(el),
      inertia: !calm && el === yarn,
      clickableTest: () => false,
      minimumMovement: 4,
      zIndexBoost: false,
      cursor: 'grab',
      activeCursor: 'grabbing',
      onPress() {
        wake();
        lastX = this.x;
      },
      onDragStart() {
        dragging = el;
        // a toy pulled out from under her paw slips free
        if (hold.el === el) gsap.to(hold, { active: 0, duration: 0.12 });
      },
      onDrag() {
        lastMove = now();
        lastActivity = lastMove;
        if (el === yarn) roll();
        if (el === wand && tuftSwing) tuftSwing(clamp((lastX - this.x) * 1.4, -34, 34));
        lastX = this.x;
      },
      onRelease() {
        if (el === wand) tuftSwing?.(0);
        if (!this.isThrowing && dragging === el) released(el);
      },
      onThrowUpdate() {
        rolling = true;
        lastMove = now();
        roll();
      },
      onThrowComplete() {
        released(el);
      },
      onClick() {
        toyTap(el);
      },
    });
    drags.push(d);
  }

  // The mug (as play.web.ts): it falls off the sill; she startles, then watches it.
  const mugDrop = () => SILL.floorY - 35 - (mug.offsetTop + mug.offsetHeight / 2);
  let droppedAt = 0;
  const startle = () => {
    if (calm) return;
    gsap.fromTo(pose, { pupil: 1 }, { pupil: 1.45, duration: 0.15, yoyo: true, repeat: 1, repeatDelay: 0.9 });
    if (mode !== 'busy') gsap.fromTo(pos, { z: pos.z }, { z: pos.z + 14, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 });
  };
  const dropMug = () => {
    if (fallen) return;
    fallen = true;
    droppedAt = now();
    mugDrag.disable();
    wake();
    watchMug = true;
    const dy = mugDrop();
    const land = () => {
      startle();
      later.push(
        gsap.delayedCall(calm ? 0 : 0.9, () => {
          watchMug = false;
          happy(1);
        }),
      );
    };
    if (calm) {
      gsap.set(mug, { x: '+=24', y: dy, rotation: 90 });
      land();
      return;
    }
    gsap
      .timeline({ onComplete: land })
      .to(mug, { x: '+=30', duration: 0.5, ease: 'none' })
      .to(mug, { y: dy, duration: 0.5, ease: 'power2.in' }, 0)
      .to(mug, { rotation: 96, duration: 0.5, ease: 'power1.in' }, 0)
      .to(mug, { y: dy - 9, rotation: 90, duration: 0.12, ease: 'power2.out' })
      .to(mug, { y: dy, duration: 0.14, ease: 'power2.in' });
  };
  const restoreMug = () => {
    if (!fallen) return;
    gsap.to(mug, { x: 0, y: 0, rotation: 0, duration: calm ? 0 : 0.6, ease: 'power2.inOut', onComplete: () => { fallen = false; mugDrag.enable(); } });
  };
  gsap.set(mug, { transformOrigin: '50% 50%' });
  gsap.set(yarnBody, { svgOrigin: '452 742' });
  if (tuft) gsap.set(tuft, { svgOrigin: '470 848' });
  const [mugDrag] = Draggable.create(mug, {
    type: 'x',
    bounds: { minX: SILL.x0 - mug.offsetLeft, maxX: SILL.edge + 30 - mug.offsetLeft - mug.offsetWidth / 2 },
    clickableTest: () => false,
    minimumMovement: 4,
    zIndexBoost: false,
    cursor: 'grab',
    activeCursor: 'grabbing',
    onPress() {
      wake();
    },
    onDrag() {
      if (mug.offsetLeft + mug.offsetWidth / 2 + this.x > SILL.edge) {
        this.endDrag();
        dropMug();
      }
    },
    onClick() {
      toyTap(mug);
    },
  });
  drags.push(mugDrag);

  const off: (() => void)[] = [];
  const listen = (el: EventTarget, type: string, fn: (e: any) => void) => {
    el.addEventListener(type, fn);
    off.push(() => el.removeEventListener(type, fn));
  };
  listen(mug, 'click', () => fallen && now() - droppedAt > 500 && restoreMug());
  const keyAct = (el: HTMLElement, fn: () => void) =>
    listen(el, 'keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      fn();
    });
  for (const el of [mouse, yarn, wand, mug].filter(Boolean) as HTMLElement[]) keyAct(el, () => toyTap(el));

  // Petting her: happy eyes, her head pushes up into the hand; pester her and she goes to the box.
  const pet = () => {
    wake();
    const t = now();
    pets = pets.filter((p) => t - p < 3000).concat(t);
    if (pets.length >= 5 && box && mode !== 'box') {
      pets = [];
      if (mode === 'busy') wantsBox = true;
      else enterBox();
      return;
    }
    happy(1);
    if (calm) return;
    gsap.to(pose, { headTurn: -12, duration: 0.2, ease: 'power2.out' });
    gsap.to(pose, { headTurn: 0, duration: 0.5, delay: 0.8, ease: 'sine.inOut', overwrite: false });
    gsap.fromTo(pose, { tail: pose.tail }, { tail: 22, duration: 0.3, yoyo: true, repeat: 1, repeatDelay: 0.6 });
    if (mode === 'home') gsap.fromTo(pose, { knead: 0 }, { knead: 1, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' });
  };
  listen(kitten, 'click', pet);
  keyAct(kitten, pet);
  if (box) {
    const boxTap = () => (mode === 'box' ? goHome() : mode === 'busy' ? (wantsBox = true) : enterBox());
    listen(box, 'click', boxTap);
    keyAct(box, boxTap);
  }
  const rustle = () => {
    wake();
    focus = { x: 990, y: 260 };
    focusAt = now();
    if (calm) return;
    gsap.fromTo(branch, { rotation: 0 }, { rotation: 2.4, svgOrigin: '1124 196', duration: 0.16, yoyo: true, repeat: 5, ease: 'sine.inOut' });
  };
  listen(r.window, 'click', rustle);
  keyAct(r.window, rustle);
  listen(stage, 'pointermove', (e: PointerEvent) => {
    pointer = toBoard(e.clientX, e.clientY);
    pointerAt = now();
    lastActivity = pointerAt;
    if (mode === 'sleep' && pointerAt - napSince > 2500) wake();
  });
  listen(stage, 'pointerdown', () => {
    lastActivity = now();
    if (mode === 'sleep') wake();
  });
  listen(stage, 'pointerleave', () => {
    pointer = null;
  });
  listen(document, 'keydown', (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.closest('input, textarea, [contenteditable], [role="dialog"]') || e.metaKey || e.ctrlKey)) return;
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-5);
    if (typed !== 'mocha') return;
    typed = '';
    wake();
    if (calm) return happy(1.2);
    gsap.timeline().to(pose, { blink: 0.12, duration: 0.45, ease: 'sine.inOut' }).to(pose, { blink: 1, duration: 0.45, ease: 'sine.inOut' }, '+=0.5').call(() => happy(1.2));
  });

  // Blinks, and now and then something to do at home.
  const blink = () => {
    later.push(
      gsap.delayedCall(3 + Math.random() * 3.5, () => {
        if (mode !== 'sleep' && !calm) gsap.fromTo(pose, { blink: 1 }, { blink: 0.1, duration: 0.08, yoyo: true, repeat: Math.random() < 0.22 ? 3 : 1, ease: 'power2.in' });
        blink();
      }),
    );
  };
  const fidget = () => {
    later.push(
      gsap.delayedCall(4.5 + Math.random() * 5, () => {
        if (mode === 'home' && !dragging && !calm) {
          const r = Math.random();
          if (r < 0.35) gsap.fromTo(pose, { tailWave: 16 }, { tailWave: POSTURES.lie.tailWave, duration: 1.2, ease: 'power2.out' });
          else if (r < 0.7) gsap.timeline().to(pose, { headTurn: 12, duration: 0.45, ease: 'back.out(2)' }).to(pose, { headTurn: 0, duration: 0.5, ease: 'power2.inOut' }, '+=1.1');
          else {
            happy(2.2);
            gsap.fromTo(pose, { knead: 0 }, { knead: 1, duration: 0.25, yoyo: true, repeat: 7, ease: 'sine.inOut' });
          }
        }
        fidget();
      }),
    );
  };

  // ---------- drawing ----------
  type Layer = { sprite: Sprite; vb: { x: number; y: number; w: number; h: number } };
  const toys: { el: HTMLElement; base?: Layer; part?: Layer; origin?: Vec; angle?: () => number; key: () => number }[] = [];
  let boxFront: Layer | null = null;
  let shadow: HTMLCanvasElement | null = null;
  const drawLayer = (L: Layer, el: HTMLElement, extra?: (c: CanvasRenderingContext2D) => void) => {
    const p = at(el);
    const s = el.offsetWidth / L.vb.w;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(s, s);
    ctx.translate(-L.vb.x, -L.vb.y);
    extra?.(ctx);
    ctx.drawImage(L.sprite.img, L.sprite.x, L.sprite.y, L.sprite.w, L.sprite.h);
    ctx.restore();
  };
  const drawPart = (L: Layer, el: HTMLElement, origin: Vec, deg: number) =>
    drawLayer(L, el, (c) => {
      c.translate(origin[0], origin[1]);
      c.rotate((deg * Math.PI) / 180);
      c.translate(-origin[0], -origin[1]);
    });

  // ---------- one ticker: steer, solve, draw ----------
  let onScreen = true;
  let lastT = now();
  let ready = false;
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) gsap.globalTimeline.resume();
    else gsap.globalTimeline.pause();
  });
  io.observe(stage);
  let hit = { x: 0, y: 0, w: 0, h: 0 };

  const tick = () => {
    if (!onScreen) return;
    const t = now();
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;
    const time = t / 1000;

    // She faces where she walks, except when stalking: then she keeps her eyes on the toy, and steps back if she must.
    {
      const onPrey = dragging && (mode === 'stalk' || stalkEntry === token) && pos.z < 1;
      const lead = onPrey ? contactOf(dragging!).x - pos.x : goal ? goal.x - pos.x : 0;
      if (Math.abs(lead) > 24) {
        const dir = lead > 0 ? 1 : -1;
        if (dir !== facing) {
          facing = dir;
          gsap.to(face, { s: dir, duration: calm ? 0 : 0.34, ease: 'sine.inOut' });
        }
      }
    }
    // Steering: toward the goal, easing in and out; the distance walked drives her gait.
    if (goal) {
      const dx = goal.x - pos.x;
      const dy = goal.gy - pos.gy;
      const d = Math.hypot(dx, dy);
      if (d < 4) {
        const done = goal.done;
        goal = null;
        vel.x = vel.y = 0;
        done();
      } else {
        const sp = Math.min(goal.speed, d * 3.2);
        vel.x += ((dx / d) * sp - vel.x) * Math.min(1, dt * 7);
        vel.y += ((dy / d) * sp - vel.y) * Math.min(1, dt * 7);
      }
    } else {
      vel.x *= Math.max(0, 1 - dt * 12);
      vel.y *= Math.max(0, 1 - dt * 12);
    }
    if (Math.abs(vel.x) + Math.abs(vel.y) > 0.5) {
      pos.x += vel.x * dt;
      pos.gy += vel.y * dt;
      depth = pos.gy;
      // signed along the way she faces, so stepping backwards runs the stride backwards and her feet stay planted
      travelled += (vel.x * facing < -1 ? -1 : 1) * Math.hypot(vel.x, vel.y * 0.6) * dt;
    }
    const speed = Math.hypot(vel.x, vel.y);
    gaitAmt += (clamp(speed / 50, 0, 1) - gaitAmt) * Math.min(1, dt * 8);

    // The stalk: a toy moving near her. She gets down, creeps up to it, crouches, waits.
    if (dragging && dragging !== mug && (mode === 'home' || mode === 'sleep' || mode === 'floor' || mode === 'stalk')) {
      const c = contactOf(dragging);
      if (inRange(c)) {
        if (mode !== 'stalk') {
          mode = 'stalk';
          const tk = begin();
          stalkEntry = tk;
          const el = dragging;
          (async () => {
            mode = 'busy';
            await getDown(tk, () => contactOf(dragging ?? el).x);
            if (tk !== token) return;
            await posture('stalk', 0.25);
            mode = 'stalk';
            void el;
          })();
        } else if (!goal || Math.abs(goal.x - standable(c.x - Math.sign(c.x - pos.x || 1) * STANDOFF, c.x >= pos.x ? 1 : -1)) > 40) {
          const dir = c.x >= pos.x ? 1 : -1;
          const gx = standable(c.x - dir * STANDOFF, dir);
          if (Math.abs(gx - pos.x) > 30) void walkTo(gx, groundOf(dragging) + 6, 150);
        }
        if (mode === 'stalk') {
          const stillToy = t - lastMove > 480;
          pose.wiggle += ((stillToy ? 1 : 0) - pose.wiggle) * Math.min(1, dt * 6);
          if (stillToy && t - lastPounce > 1000) pounce(dragging);
        }
      } else if (mode === 'stalk') {
        begin();
        mode = 'floor';
        floorSince = t;
        void posture('stand', 0.25);
      }
    }
    if (mode === 'floor' && !seated && !goal && t - floorSince > 600 && !dragging && !rolling) {
      seated = true;
      void settle();
    }
    if (mode === 'floor' && t - floorSince > 5200 && !dragging && !rolling) void goHome();
    if (mode === 'home' && t - lastActivity > (night ? NAP_AFTER_NIGHT : NAP_AFTER)) nap();

    // Where she looks: what moves, else the pointer; her head turns, her pupils go to it.
    let target: Pt | null = null;
    if (mode !== 'sleep') {
      if (hold.el) target = contactOf(hold.el);
      else if (dragging) target = contactOf(dragging);
      else if (rolling) target = centre(yarn);
      else if (watchMug) target = centre(mug);
      else if (focus && t - focusAt < 2200) target = focus;
      else if ((goal || mode === 'floor') && nearest(220, true)) target = contactOf(nearest(220, true)!);
      else if (pointer && t - pointerAt < 4000) target = pointer;
    }
    const headAt = toWorld(pointOnHead(solved, HEAD_CENTRE));
    let gz = 0;
    let ex = 0;
    let ey = 0;
    if (target && !calm) {
      const dx = (target.x - headAt.x) * view().head;
      const dy = target.y - headAt.y;
      const d = Math.hypot(dx, dy) || 1;
      const close = Math.min(1, d / 90);
      gz = clamp((dy / d) * 16 * close * (dx > -40 ? 1 : 0.5), -16, 16);
      ex = clamp((dx / d) * 4.6 * close, -4.6, 4.6);
      ey = clamp((dy / d) * 3.6 * close, -3.6, 3.6);
    }
    const k = Math.min(1, dt * 7);
    look.gaze += (gz - look.gaze) * k;
    look.ex += (ex - look.ex) * Math.min(1, dt * 12);
    look.ey += (ey - look.ey) * Math.min(1, dt * 12);

    // Her feet: stepping on the floor with the gait, a paw on a toy, or reaching for one mid-air.
    const breath = calm ? 0 : Math.sin(time * 4.2) * (mode === 'sleep' ? 0.9 : 0.6);
    // turning round she dips a little, her weight coming off her feet to swing
    const p = { ...pose, lift: pose.lift + breath - (1 - Math.abs(face.s)) * 7 * pose.stand };
    const feet: Feet = neutralFeet(p, time);
    // the walk: a slow creep when she's low, with shorter, lower steps; higher steps over a toy underfoot
    const underfoot = gaitAmt > 0.2 && toysOnFloor().some((el) => Math.abs(contactOf(el).x - pos.x) < 90 && Math.abs(groundOf(el) - pos.gy) < 40);
    const sway = walk(feet, travelled / (STRIDE * SK), gaitAmt, underfoot ? 24 : pose.lift < 36 ? 8 : 13);
    if (pose.reach > 0.01) {
      const want = reachFor?.();
      const m = bodyMatrix(p, time);
      const sh: Vec = [m[0] * 446 + m[2] * 326 + m[4], m[1] * 446 + m[3] * 326 + m[5]];
      let aim: Vec = [sh[0] + 104, sh[1] + 34];
      if (want) {
        const c = toChar(want);
        const v: Vec = [c[0] - sh[0], c[1] - sh[1]];
        const l = Math.hypot(v[0], v[1]);
        aim = l > 116 ? [sh[0] + (v[0] / l) * 116, sh[1] + (v[1] / l) * 116] : c;
      }
      const hipT = (h: Vec): Vec => [h[0] - 64, h[1] + 30];
      const mix = (a: Vec, b: Vec, w: number): Vec => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
      feet.fore.near = mix(feet.fore.near, aim, pose.reach);
      feet.fore.far = mix(feet.fore.far, [aim[0] - 22, aim[1] + 6], pose.reach);
      feet.hind.near = mix(feet.hind.near, hipT(feet.hind.near), pose.reach);
      feet.hind.far = mix(feet.hind.far, hipT(feet.hind.far), pose.reach);
    }
    // paws on an edge: both forepaws to the spot, side by side
    if (perch.at && perch.amt > 0.01) {
      const c = toChar(perch.at());
      const to = (f: Vec, d: number): Vec => [f[0] + (c[0] + d - f[0]) * perch.amt, f[1] + (c[1] - f[1]) * perch.amt];
      feet.fore.near = to(feet.fore.near, 0);
      feet.fore.far = to(feet.fore.far, -16);
    }
    if (hold.el && hold.active > 0.01) {
      const c = toChar(contactOf(hold.el));
      const target2: Vec = [c[0] - 8, c[1] - hold.press * 16];
      feet.fore.near = [feet.fore.near[0] + (target2[0] - feet.fore.near[0]) * hold.active, feet.fore.near[1] + (target2[1] - feet.fore.near[1]) * hold.active];
    }
    // ears: pricked toward what moves, flat for a moment when something comes at her
    const yarnAt = centre(yarn);
    if (rolling && !calm && mode !== 'sleep' && t - lastStartle > 2500 && Math.abs(yarnAt.x - pos.x) < 120 && Math.abs(yarnAt.y + 40 - pos.gy) < 70) {
      lastStartle = t;
      ear.flatUntil = t + 700;
      startle();
    }
    const alert = mode !== 'sleep' && (dragging || rolling || watchMug || (pointer && t - pointerAt < 600)) ? -0.55 : 0;
    ear.bias += ((t < ear.flatUntil ? 1.6 : alert) - ear.bias) * Math.min(1, dt * (t < ear.flatUntil ? 14 : 5));
    p.ears = clamp(pose.ears + ear.bias, -1, 1);
    const kn = pose.knead;
    const paws = [Math.sin(time * 9) * 4 * kn, Math.sin(time * 9) * -14 * kn, Math.sin(time * 9) * 16 * kn];
    solved = solve(p, feet, look.gaze, time, paws, sway);
    // a paw that can't reach its toy any more lets go
    if (hold.el && hold.active > 0.5) {
      const tip = foreTip(solved, 'near');
      const c = toChar(contactOf(hold.el));
      if (Math.hypot(tip[0] - c[0], tip[1] - c[1]) > 40) hold.active = Math.max(0, hold.active - dt * 6);
    }

    if (!ready || !art) return;
    // Her hit area follows her outline.
    const [bx0, by0, bx1, by1] = outline(solved);
    const a = toWorld([bx0, by0]);
    const b = toWorld([bx1, by1]);
    const nh = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    if (Math.abs(nh.x - hit.x) + Math.abs(nh.y - hit.y) + Math.abs(nh.w - hit.w) + Math.abs(nh.h - hit.h) > 3) {
      hit = nh;
      Object.assign(kitten.style, { left: `${nh.x}px`, top: `${nh.y}px`, width: `${nh.w}px`, height: `${nh.h}px` });
    }

    // Draw: everything on the floor in order of where it stands, nearest last.
    ctx.setTransform(px, 0, 0, px, -region.x * px, -region.y * px);
    ctx.clearRect(region.x, region.y, region.w, region.h);
    const items: { key: number; draw: () => void }[] = [];
    for (const toy of toys) {
      items.push({
        key: toy.key(),
        draw: () => {
          if (toy.el === mouse && toy.base) {
            drawLayer(toy.base, mouse, (c) => {
              c.translate(612, 450);
              c.scale(1 / squash.mouse ** 0.4, squash.mouse);
              c.translate(-612, -450);
            });
            return;
          }
          if (toy.base) drawLayer(toy.base, toy.el);
          if (toy.part && toy.origin && toy.angle) drawPart(toy.part, toy.el, toy.origin, toy.angle());
        },
      });
    }
    if (boxFront && box) items.push({ key: BOX.front, draw: () => drawLayer(boxFront!, box) });
    if (box && inBox && depth < BOX.front && perch.amt > 0.3) {
      // the paws over the rim hang in front of the box's face; the rest of her is behind it
      items.push({
        key: BOX.front + 0.1,
        draw: () => {
          const b = boxSpan();
          ctx.save();
          ctx.beginPath();
          ctx.rect(b.x0 - 20, rimY() - 60, b.x1 - b.x0 + 40, 60 + 16 * SK);
          ctx.clip();
          ctx.translate(pos.x, screenY());
          ctx.scale(SK, SK);
          ctx.translate(-ANCHOR[0], -ANCHOR[1]);
          drawForepaws(ctx, art!, p, solved, view());
          ctx.restore();
        },
      });
    }
    items.push({
      key: depth + 0.5,
      draw: () => {
        // her shadow, on whatever she's over
        if (shadow && !inBox) {
          const groundZ = onHome() || (Math.abs(pos.x - HOME.x) < 160 && Math.abs(pos.gy - HOME.gy) < 3) ? HOME.z : 0;
          const hgt = Math.max(0, pos.z - groundZ);
          const sc = 1 / (1 + hgt / 160);
          ctx.globalAlpha = 0.9 * sc;
          ctx.drawImage(shadow, pos.x - 150 * sc, pos.gy - groundZ - 16 * sc, 300 * sc, 32 * sc);
          ctx.globalAlpha = 1;
        }
        ctx.save();
        // Behind the box's front she is inside it: below the rim, only between its walls.
        if (inBox && box && depth < BOX.front) {
          const k = box.offsetWidth / 230;
          const bx = at(box).x;
          ctx.beginPath();
          ctx.rect(region.x, region.y, region.w, at(box).y + (BOX.rim + 1 - 600) * k - region.y);
          ctx.rect(bx + 14 * k, region.y, 196 * k, at(box).y + 140 * k - region.y);
          ctx.clip();
        }
        ctx.translate(pos.x, screenY());
        ctx.scale(SK, SK);
        ctx.translate(-ANCHOR[0], -ANCHOR[1]);
        drawCat(ctx, art!, p, solved, [look.ex, look.ey], time, view());
        ctx.restore();
      },
    });
    items.sort((i, j) => i.key - j.key).forEach((i) => i.draw());
  };
  gsap.ticker.add(tick);

  // ---------- start: paint the pieces, then hand the room to the canvas ----------
  let alive = true;
  (async () => {
    const t0 = now();
    const cam = world.getBoundingClientRect().width / 1600;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const kitScale = clamp(SK * cam * dpr * 1.2, 1.2, 2.6);
    const boardScale = clamp(cam * dpr * 1.2, 1, 2.6);
    const svgOf = (el: HTMLElement | null) => el?.querySelector('svg') as SVGSVGElement | null;
    const [catA, mouseA, yarnBase, yarnBall, wandStick, wandTuft, boxA] = await Promise.all([
      catArt(still, defs, kitScale),
      layerArt(svgOf(mouse)!, defs, boardScale / SK),
      layerArt(svgOf(yarn)!, defs, boardScale, undefined, '.toy-body'),
      layerArt(svgOf(yarn)!, defs, boardScale, '.toy-body'),
      wand ? layerArt(svgOf(wand)!, defs, boardScale, undefined, '.wand-tuft') : Promise.resolve(null),
      wand ? layerArt(svgOf(wand)!, defs, boardScale, '.wand-tuft') : Promise.resolve(null),
      box ? layerArt(svgOf(box)!, defs, boardScale) : Promise.resolve(null),
    ]);
    if (!alive) return;
    art = catA;
    toys.push({ el: mouse, base: mouseA, key: () => groundOf(mouse) });
    toys.push({ el: yarn, base: yarnBase, part: yarnBall, origin: [452, 742], angle: () => gsap.getProperty(yarnBody, 'rotation') as number, key: () => groundOf(yarn) });
    if (wand && wandStick && wandTuft && tuft) toys.push({ el: wand, base: wandStick, part: wandTuft, origin: [470, 848], angle: () => gsap.getProperty(tuft, 'rotation') as number, key: () => groundOf(wand) });
    boxFront = boxA;
    shadow = document.createElement('canvas');
    shadow.width = 300;
    shadow.height = 32;
    const sc = shadow.getContext('2d')!;
    const g = sc.createRadialGradient(150, 16, 4, 150, 16, 150);
    g.addColorStop(0, 'rgba(56, 34, 25, 0.16)');
    g.addColorStop(1, 'rgba(56, 34, 25, 0)');
    sc.setTransform(1, 0, 0, 32 / 300, 0, 0);
    sc.fillStyle = g;
    sc.fillRect(0, 0, 300, 300);
    ready = true;
    tick();
    stage.classList.add('unified-ready');
    report({ phase: 'art-ready', at: now(), ms: now() - t0 });
  })().catch((e: Error) => {
    console.warn("The unified room couldn't paint its pieces; it stays a still picture.", e);
    report({ phase: 'error', at: now(), message: e.message });
  });

  if (!calm) {
    blink();
    fidget();
  }

  return () => {
    alive = false;
    begin();
    gsap.ticker.remove(tick);
    io.disconnect();
    ro.disconnect();
    bandRo.disconnect();
    off.forEach((f) => f());
    drags.forEach((d) => d.kill());
    later.forEach((l) => l.kill());
    gsap.killTweensOf([pose, pos, face, hold, squash, perch]);
    gsap.globalTimeline.resume();
    gsap.set([mouse, yarn, wand, mug].filter(Boolean), { clearProps: 'transform' });
    stage.classList.remove('unified-ready');
    kitten.style.removeProperty('left');
    kitten.style.removeProperty('top');
    kitten.style.removeProperty('width');
    kitten.style.removeProperty('height');
  };
}
