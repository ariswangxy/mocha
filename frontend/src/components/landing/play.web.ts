/**
 * The room, playable (web only, loaded after the room has painted). It works on the room's DOM
 * directly, so nothing re-renders while she plays: GSAP moves the layers, Draggable and Inertia
 * give the toys to the hand, and one ticker decides where she looks and when she pounces.
 *
 * Her states: home (on her cushion), stalk (a toy is moving near her: she crouches and wiggles),
 * leap (in the air), away (landed somewhere else; she goes home after a moment), box (in the box,
 * her head over the rim), nap (eyes shut, a few z's). Anything she does can be interrupted.
 *
 * At home her paws stay tucked under her chin. She breathes, and now and then, at random, her
 * tail flicks, she tilts her head, she bats the air with a paw or kneads. Her paws only reach out
 * to land on something, and fold back after.
 *
 * Reduced motion: no idle loops, no leaps or wiggles (she changes state in place: looks, smiles,
 * sleeps), toys move only as far as the hand moves them, and her eyes don't follow the pointer.
 */
import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { FLOOR, KITTEN, LEGS, SILL } from './roomArt.web';

gsap.registerPlugin(Draggable, InertiaPlugin);

export type RoomRefs = {
  stage: HTMLElement;
  world: HTMLElement;
  backdrop: SVGSVGElement;
  kitten: HTMLElement;
  mouse: HTMLElement;
  yarn: HTMLElement;
  wand: HTMLElement | null;
  mug: HTMLElement;
  box: HTMLElement | null;
  window: HTMLElement;
  narrow: boolean;
  calm: boolean;
  night: boolean;
};

type Pt = { x: number; y: number };
type Mode = 'home' | 'stalk' | 'leap' | 'away' | 'box' | 'nap';
/** Foreleg joint rotations, degrees from the folded rest: near upper, fore, paw; far upper, fore, paw. */
type Pose = [number, number, number, number, number, number];
const REST: Pose = [0, 0, 0, 0, 0, 0];
// Unfolding a leg back to how it's painted: the reach she lands on a toy with.
const unfold = (t: [number, number, number]) => [-t[0], t[0] - t[1], t[1] - t[2]];
const REACH = [...unfold(LEGS.near.turn), ...unfold(LEGS.far.turn)] as Pose;
const STRETCH: Pose = [-35, 24, -17, -31, 22, -15];
const LIFT: Pose = [-24, -32, 30, 0, 0, 0];
const TAP: Pose = [-11, -8, 3, 0, 0, 0];
const CROUCH: Pose = [9, 0, 0, 8, 0, 0];
// Asleep, her forelegs fold under her like a loaf: elbows forward under her chin, forearms back
// along her chest, paws tucked beneath it, toes pointing back (world angles, degrees).
const folded = (g: typeof LEGS.near, nap: [number, number, number]) => {
  const local = (w: number[]) => [w[0], w[1] - w[0], w[2] - w[1]];
  const a = local(nap);
  const b = local(g.drawn.map((d, i) => d + g.turn[i]));
  // each joint the short way round, so the elbows close rather than open
  return a.map((v, i) => ((((v - b[i] + 180) % 360) + 360) % 360) - 180);
};
/** How far she tips back to lie level when she sleeps (degrees; her body is painted crouching forward). */
const LEVEL = -12;
const FOLD = [...folded(LEGS.near, [22, 188, 168]), ...folded(LEGS.far, [28, 192, 172])] as Pose;

const S = KITTEN.s;
const KW = KITTEN.vb.w * S;
const lx = (x: number) => (x - KITTEN.vb.x) * S;
const ly = (y: number) => (y - KITTEN.vb.y) * S;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Where her head sits when she's in the box: over the rim, behind its front. */
const BOX_HEAD = { x: 268, y: 606 };
const NAP_AFTER = 20000;
const NAP_AFTER_NIGHT = 7000;

export function startRoom(r: RoomRefs): () => void {
  const { stage, world, backdrop, kitten, mouse, yarn, wand, mug, box, narrow, calm, night } = r;
  const floor = narrow ? FLOOR.narrow : FLOOR.wide;
  const q = <T extends Element>(sel: string, root: ParentNode = kitten) => root.querySelector(sel) as T;
  // Squash, stretch, wiggle and startle move the layer's own <svg> (a composited box), never the
  // filtered paint inside it, so the gouache is painted once and only moved.
  const art = kitten.querySelector('svg') as SVGSVGElement;
  const tail = q<SVGGElement>('.k-tail');
  const body = q<SVGGElement>('.k-body');
  const head = q<SVGGElement>('.k-head');
  const eyes = q<SVGGElement>('.k-eyes');
  const pupils = q<SVGGElement>('.k-pupils');
  const happyEyes = q<SVGGElement>('.k-happy');
  const sleepEyes = q<SVGGElement>('.k-sleep');
  const near = q<SVGGElement>('.k-near');
  const far = q<SVGGElement>('.k-far');
  const pads = q<SVGGElement>('.k-pads');
  const loaf = q<SVGGElement>('.k-loaf');
  const whole = q<SVGGElement>('.k-all');
  const joints = [near, q<SVGGElement>('.k-near-fore'), q<SVGGElement>('.k-near-paw'), far, q<SVGGElement>('.k-far-fore'), q<SVGGElement>('.k-far-paw')];
  const zs = q<SVGGElement>('.k-z');
  const branch = backdrop.querySelector('.room-branch') as SVGGElement;
  const yarnBody = yarn.querySelector('.toy-body') as SVGGElement;
  const tuft = wand?.querySelector('.wand-tuft') as SVGGElement | undefined;

  let mode: Mode = 'home';
  let face = 1;
  let act: gsap.core.Timeline | null = null;
  let wiggle: gsap.core.Tween | null = null;
  let homeTimer: gsap.core.Tween | null = null;
  let boxTimer: gsap.core.Tween | null = null;
  let happyTimer: gsap.core.Tween | null = null;
  let zLoop: gsap.core.Timeline | null = null;
  let dragging: HTMLElement | null = null;
  let rolling = false;
  let pointer: Pt | null = null;
  let pointerAt = 0;
  let focus: Pt | null = null;
  let focusAt = 0;
  let watchMug = false;
  let lastMove = 0;
  let lastPounce = 0;
  let lastActivity = performance.now();
  let napSince = 0;
  let onScreen = true;
  let fallen = false;
  let pets: number[] = [];
  let typed = '';
  let hiddenAt = 0;
  let wantsBox = false;
  const drags: Draggable[] = [];
  const off: (() => void)[] = [];
  const listen = (el: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(type, fn, opts);
    off.push(() => el.removeEventListener(type, fn, opts));
  };

  const ctx = gsap.context(() => {
    // The page paints her asleep (see Kitten), her tip and head droop as attributes; GSAP takes
    // them over from here (nap(true) puts them back), so it never reads them.
    for (const el of [whole, head]) el.removeAttribute('transform');
    gsap.set(kitten, { transformOrigin: '50% 86%' });
    gsap.set(head, { svgOrigin: '446 300' });
    gsap.set(pupils, { svgOrigin: '472 277' });
    gsap.set(eyes, { svgOrigin: '471 272' });
    const pt = (p: number[]) => `${p[0]} ${p[1]}`;
    [LEGS.near, LEGS.far].forEach((g, i) => {
      gsap.set(joints[i * 3], { svgOrigin: pt(g.S) });
      gsap.set(joints[i * 3 + 1], { svgOrigin: pt(g.restE) });
      gsap.set(joints[i * 3 + 2], { svgOrigin: pt(g.restW) });
    });
    gsap.set(tail, { svgOrigin: '244 214' });
    // the middle of her belly: asleep she tips level about it
    gsap.set(whole, { svgOrigin: '375 330' });
    gsap.set(art, { transformOrigin: '50% 86%', force3D: true });
    gsap.set(yarnBody, { svgOrigin: '452 742' });
    if (tuft) gsap.set(tuft, { svgOrigin: '470 848' });
    gsap.set(mug, { transformOrigin: '50% 50%' });
  }, stage);

  // Where things are, on the board.
  const now = () => performance.now();
  const kPos = (): Pt => ({ x: gsap.getProperty(kitten, 'x') as number, y: gsap.getProperty(kitten, 'y') as number });
  const kPoint = (x: number, y: number): Pt => {
    const p = kPos();
    return { x: KITTEN.left + p.x + (face > 0 ? lx(x) : KW - lx(x)), y: KITTEN.top + p.y + ly(y) };
  };
  const headAt = () => kPoint(472, 272);
  const centre = (el: HTMLElement): Pt => ({
    x: el.offsetLeft + el.offsetWidth / 2 + (gsap.getProperty(el, 'x') as number),
    y: el.offsetTop + el.offsetHeight / 2 + (gsap.getProperty(el, 'y') as number),
  });
  const toBoard = (cx: number, cy: number): Pt => {
    const b = world.getBoundingClientRect();
    const s = b.width / 1600;
    return { x: (cx - b.left) / s, y: (cy - b.top) / s };
  };
  const atHome = () => Math.abs(kPos().x) < 1 && Math.abs(kPos().y) < 1;

  // A curious head tilt, on top of wherever she's looking.
  const tilt = { v: 0 };
  // Her eyes and head follow what she's interested in.
  const pupilX = gsap.quickTo(pupils, 'x', { duration: 0.25, ease: 'power3' });
  const pupilY = gsap.quickTo(pupils, 'y', { duration: 0.25, ease: 'power3' });
  const headTurn = gsap.quickTo(head, 'rotation', { duration: 0.55, ease: 'power3' });
  // Only when what she looks at changes: the head is painted through filters, and setting its
  // transform every frame (even to the same value) repaints it every frame.
  let gaze = { x: 0, y: 0, r: 0 };
  const aim = (x: number, y: number, r: number) => {
    if (Math.abs(x - gaze.x) > 0.08 || Math.abs(y - gaze.y) > 0.08) {
      pupilX(x);
      pupilY(y);
    }
    if (Math.abs(r - gaze.r) > 0.4) headTurn(r);
    gaze = { x, y, r: Math.abs(r - gaze.r) > 0.4 ? r : gaze.r };
  };
  const look = (t: Pt | null) => {
    if (calm || !t) return aim(0, 0, mode === 'nap' ? 9 : Math.round(tilt.v));
    const h = headAt();
    const dx = (t.x - h.x) * face;
    const dy = t.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    const close = Math.min(1, d / 90);
    aim(clamp((dx / d) * 4.6 * close, -4.6, 4.6), clamp((dy / d) * 3.6 * close, -3.6, 3.6), Math.round(clamp(dy / 38, -10, 10) * (dx > -40 ? 1 : 0.45) + tilt.v));
  };

  // Idle life: breathing, tail, blinks, and now and then something to do with her paws.
  let sway: gsap.core.Tween | null = null;
  const tailSway = (on: boolean, range = 7, period = 2.4) => {
    sway?.kill();
    sway = null;
    if (!on || calm) return;
    gsap.set(tail, { rotation: 3 });
    sway = gsap.to(tail, { rotation: -range, duration: period, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  };
  // A breath: the whole layer (composited, so the paint isn't redone) swells a little from her belly.
  const breath = calm ? null : gsap.to(kitten, { scaleY: 1.012, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  let blinkCall: gsap.core.Tween | null = null;
  const blink = () => {
    blinkCall = gsap.delayedCall(3 + Math.random() * 3.5, () => {
      if (mode !== 'nap' && !calm) {
        const twice = Math.random() < 0.22;
        gsap.fromTo(eyes, { scaleY: 1 }, { scaleY: 0.1, duration: 0.08, yoyo: true, repeat: twice ? 3 : 1, repeatDelay: twice ? 0.06 : 0, ease: 'power2.in' });
      }
      blink();
    });
  };
  // Her forelegs: tween every joint to a pose, in a timeline.
  const toPose = (tl: gsap.core.Timeline, p: Pose, vars: gsap.TweenVars, at?: gsap.Position) => {
    joints.forEach((j, i) => tl.to(j, { rotation: p[i], ...vars }, i === 0 ? at : '<'));
    return tl;
  };
  // One knead: the paw lifts and curls, presses down, settles.
  const knead = (tl: gsap.core.Timeline, side: 0 | 1, at: number) => {
    const [u, f, p] = joints.slice(side * 3, side * 3 + 3);
    return tl
      .to(u, { rotation: -3.5, duration: 0.17, ease: 'sine.out' }, at)
      .to(f, { rotation: -15, duration: 0.17, ease: 'sine.out' }, at)
      .to(p, { rotation: 17, duration: 0.17, ease: 'sine.out' }, at)
      .to(u, { rotation: 2.3, duration: 0.2, ease: 'power2.in' }, at + 0.17)
      .to(f, { rotation: 3, duration: 0.2, ease: 'power2.in' }, at + 0.17)
      .to(p, { rotation: -4.6, duration: 0.2, ease: 'power2.in' }, at + 0.17)
      .to([u, f, p], { rotation: 0, duration: 0.18, ease: 'sine.inOut' }, at + 0.37);
  };
  const kneading = (presses: number) => {
    const tl = gsap.timeline();
    for (let i = 0; i < presses; i++) knead(tl, (i % 2) as 0 | 1, i * 0.5);
    return tl;
  };
  // What she does with herself at home, picked at random every few seconds.
  let fidget: gsap.core.Timeline | null = null;
  const fidgets: [number, () => gsap.core.Timeline][] = [
    [2, () => gsap.timeline().call(() => tailSway(true, 13, 0.16)).call(() => tailSway(true), [], 0.7)],
    [2, () => gsap.timeline().to(tilt, { v: 12, duration: 0.45, ease: 'back.out(2)' }).to(tilt, { v: 0, duration: 0.5, ease: 'power2.inOut' }, '+=1.1')],
    [
      2,
      () => {
        const tl = toPose(gsap.timeline(), LIFT, { duration: 0.35, ease: 'power2.out' }, 0.2);
        toPose(tl, TAP, { duration: 0.1, ease: 'power2.in' }, '+=0.2');
        toPose(tl, LIFT, { duration: 0.14, ease: 'power2.out' });
        toPose(tl, TAP, { duration: 0.1, ease: 'power2.in' });
        toPose(tl, LIFT.map((v) => v * 0.85) as Pose, { duration: 0.2, ease: 'power2.out' });
        return toPose(tl, REST, { duration: 0.6, ease: 'power2.inOut' }, '+=0.3');
      },
    ],
    [
      1,
      () => {
        happy(3);
        return kneading(6);
      },
    ],
  ];
  const stopFidget = (fold = true) => {
    fidget?.kill();
    fidget = null;
    gsap.killTweensOf([...joints, tilt]);
    if (fold) {
      gsap.to(joints, { rotation: 0, duration: 0.3, ease: 'power2.out' });
      gsap.to(pads, { opacity: 0.85, duration: 0.2 });
      gsap.to([near, far], { autoAlpha: 1, duration: 0.2 });
      gsap.to(loaf, { opacity: 0, duration: 0.2 });
      gsap.to(whole, { rotation: 0, duration: 0.3 });
    }
    gsap.to(tilt, { v: 0, duration: 0.3 });
  };
  let fidgetCall: gsap.core.Tween | null = null;
  const fidgetLater = () => {
    fidgetCall = gsap.delayedCall(4.5 + Math.random() * 5, () => {
      if (mode === 'home' && !dragging && !fidget?.isActive()) {
        let r = Math.random() * fidgets.reduce((n, [w]) => n + w, 0);
        const pick = fidgets.find(([w]) => (r -= w) < 0) ?? fidgets[0];
        fidget = pick[1]();
      }
      fidgetLater();
    });
  };
  // Whenever she leaves home (or a toy is in the hand), whatever she was doing with her paws stops.
  const settle = () => {
    if (mode !== 'home' || dragging) stopFidget();
  };

  // Moods.
  const showEyes = (which: 'open' | 'happy' | 'sleep', d = calm ? 0 : 0.14) => {
    gsap.to(eyes, { autoAlpha: which === 'open' ? 1 : 0, duration: d });
    gsap.to(happyEyes, { autoAlpha: which === 'happy' ? 1 : 0, duration: d });
    gsap.to(sleepEyes, { autoAlpha: which === 'sleep' ? 1 : 0, duration: d });
  };
  const happy = (sec = 1) => {
    happyTimer?.kill();
    showEyes('happy');
    if (!calm) {
      tailSway(false);
      gsap.to(tail, { rotation: -16, duration: 0.3, ease: 'power2.out' });
    }
    happyTimer = gsap.delayedCall(sec, () => {
      if (mode === 'nap') return;
      showEyes('open');
      tailSway(true);
    });
  };
  const startle = () => {
    if (calm) return;
    gsap.fromTo(art, { y: 0 }, { y: -13, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 });
    gsap.fromTo(pupils, { scale: 1 }, { scale: 1.45, duration: 0.15, yoyo: true, repeat: 1, repeatDelay: 0.9 });
  };
  const stalk = (on: boolean) => {
    if (calm) return;
    if (on && !wiggle) {
      stopFidget(false);
      wiggle = gsap.fromTo(art, { x: -2 }, { x: 2.5, duration: 0.09, yoyo: true, repeat: -1, ease: 'sine.inOut' });
      gsap.to(pupils, { scale: 1.3, duration: 0.3 });
      // paws gathered under her
      joints.forEach((j, i) => gsap.to(j, { rotation: CROUCH[i], duration: 0.3 }));
      tailSway(true, 4, 0.5);
    } else if (!on && wiggle) {
      wiggle.kill();
      wiggle = null;
      gsap.to(art, { x: 0, duration: 0.2 });
      gsap.to(pupils, { scale: 1, duration: 0.3 });
      gsap.to(joints, { rotation: 0, duration: 0.3 });
      tailSway(true);
    }
  };
  /** Asleep, a flat loaf. `already` puts her there at once (how the page opens), no settling. */
  const nap = (already = false) => {
    if (mode === 'leap' || mode === 'box') return;
    const still = calm || already;
    act?.kill();
    stalk(false);
    mode = 'nap';
    napSince = now();
    settle();
    // She settles into a loaf: paws fold under her (the near one first; its pads go as it turns
    // under), then the legs go out of sight beneath her and her underside rounds into the loaf.
    gsap.killTweensOf([...joints, pads, near, far, loaf, whole]);
    if (still) {
      joints.forEach((j, i) => gsap.set(j, { rotation: FOLD[i] }));
      gsap.set(pads, { opacity: 0 });
      gsap.set([near, far], { autoAlpha: 0 });
      gsap.set(loaf, { opacity: 1 });
      gsap.set(whole, { rotation: LEVEL });
    } else {
      const tl = gsap.timeline();
      joints.forEach((j, i) => tl.to(j, { rotation: FOLD[i], duration: 1, ease: 'sine.inOut' }, i < 3 ? 0.3 : 0.8));
      tl.to(pads, { opacity: 0, duration: 0.3 }, 0.75)
        .to(loaf, { opacity: 1, duration: 0.5, ease: 'sine.inOut' }, 1.05)
        .to(near, { autoAlpha: 0, duration: 0.45, ease: 'sine.in' }, 1.15)
        .to(far, { autoAlpha: 0, duration: 0.45, ease: 'sine.in' }, 1.5)
        // and she lies level, not sliding down the cushion
        .to(whole, { rotation: LEVEL, duration: 1.8, ease: 'sine.inOut' }, 0.4);
      fidget = tl;
    }
    showEyes('sleep', still ? 0 : 0.4);
    if (already) gsap.set(head, { rotation: 9 });
    aim(0, 0, 9);
    tailSway(true, 3, 4);
    zLoop?.kill();
    if (calm) gsap.set(zs, { autoAlpha: 1 });
    else
      zLoop = gsap
        .timeline({ repeat: -1, repeatDelay: 0.6 })
        .fromTo(zs, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 1.4, ease: 'sine.out' })
        .to(zs, { autoAlpha: 0, y: -8, duration: 1.2, ease: 'sine.in' }, '+=1');
    // the page opens with her z's already showing: carry on from there
    if (already) zLoop?.seek(1.4);
  };
  const wake = () => {
    lastActivity = now();
    if (mode !== 'nap') return;
    mode = atHome() ? 'home' : 'away';
    zLoop?.kill();
    zLoop = null;
    gsap.to(zs, { autoAlpha: 0, duration: 0.2 });
    aim(0, 0, 0);
    if (!calm) {
      // the big front stretch: paws out, then folded away again
      gsap.fromTo(art, { scaleX: 1 }, { scaleX: 1.05, duration: 0.35, yoyo: true, repeat: 1, ease: 'sine.inOut' });
      stopFidget(false);
      // out of the loaf: her legs come back from under her, still folded, then stretch out
      fidget = gsap
        .timeline()
        .to(loaf, { opacity: 0, duration: 0.35, ease: 'sine.inOut' }, 0)
        .to([near, far], { autoAlpha: 1, duration: 0.3 }, 0)
        .to(whole, { rotation: 0, duration: 0.6, ease: 'sine.inOut' }, 0);
      toPose(fidget, STRETCH, { duration: 0.55, ease: 'sine.out' }, 0.25);
      toPose(fidget, REST, { duration: 0.6, ease: 'sine.inOut' }, '+=0.45');
    } else {
      joints.forEach((j) => gsap.set(j, { rotation: 0 }));
      gsap.set([near, far], { autoAlpha: 1 });
      gsap.set(loaf, { opacity: 0 });
      gsap.set(whole, { rotation: 0 });
    }
    gsap.to(pads, { opacity: 0.85, duration: calm ? 0 : 0.3, delay: calm ? 0 : 0.5 });
    happy(0.8);
    settle();
  };

  // Leaps: to a point (her paw lands on it), into the box, or home to her cushion.
  const leap = (to: Pt | null, how: 'toy' | 'box' | 'home'): Promise<void> => {
    act?.kill();
    homeTimer?.kill();
    stalk(false);
    const fromBox = mode === 'box';
    mode = 'leap';
    settle();
    const p = kPos();
    const centreX = KITTEN.left + p.x + KW / 2;
    const nextFace = how === 'home' ? 1 : how === 'box' ? -1 : to!.x < centreX - 30 ? -1 : 1;
    let nx = 0;
    let ny = 0;
    if (how === 'box') {
      nx = BOX_HEAD.x - KITTEN.left - (nextFace > 0 ? lx(472) : KW - lx(472));
      ny = BOX_HEAD.y - KITTEN.top - ly(272);
    } else if (how === 'toy') {
      // her near paw's toes, reaching, land on it
      const [tx, ty] = LEGS.near.T;
      nx = to!.x - KITTEN.left - (nextFace > 0 ? lx(tx) : KW - lx(tx));
      ny = clamp(to!.y - KITTEN.top - ly(ty), -30, 150);
    }
    const parts = [tail, body, near, far];
    if (calm) {
      face = nextFace;
      gsap.set(kitten, { x: nx, y: ny, scaleX: nextFace });
      gsap.set(parts, { autoAlpha: how === 'box' ? 0 : 1 });
      return Promise.resolve();
    }
    const dist = Math.hypot(nx - p.x, ny - p.y);
    const dur = clamp(0.36 + dist / 1500, 0.42, 0.85);
    const peak = Math.min(p.y, ny) - clamp(dist * 0.22, 50, 150);
    stopFidget(false);
    // straight out of a nap: legs out from under her, no loaf
    gsap.to(pads, { opacity: 0.85, duration: 0.2 });
    gsap.to(loaf, { opacity: 0, duration: 0.2 });
    gsap.to(whole, { rotation: 0, duration: 0.2 });
    if (!fromBox) gsap.to([near, far], { autoAlpha: 1, duration: 0.2 });
    return new Promise((done) => {
      act = gsap.timeline();
      act.to(art, { scaleY: 0.92, scaleX: 1.04, duration: 0.14, ease: 'power2.out' });
      if (fromBox) act.set(parts, { autoAlpha: 1 });
      act
        .call(() => {
          face = nextFace;
        })
        .set(kitten, { scaleX: nextFace })
        .addLabel('air')
        .to(kitten, { x: nx, duration: dur, ease: 'power1.inOut' }, 'air')
        .to(kitten, { keyframes: [{ y: peak, duration: dur * 0.5, ease: 'power2.out' }, { y: ny, duration: dur * 0.5, ease: 'power2.in' }] }, 'air')
        .to(art, { scaleY: 1.03, scaleX: 1.06, duration: dur * 0.45, ease: 'power1.out' }, 'air');
      // paws unfold in the air, out in front of her
      toPose(act, REACH, { duration: dur * 0.5, ease: 'power2.out' }, 'air');
      if (how === 'box') act.set(parts, { autoAlpha: 0 }, `air+=${dur * 0.8}`);
      act
        .to(art, { scaleY: 0.94, scaleX: 1.03, duration: 0.09, ease: 'power2.out' })
        .call(done)
        .to(art, { scaleY: 1, scaleX: 1, duration: 0.26, ease: 'power3.out' });
      // on a toy: pat pat, then fold the paws back; anywhere else they fold as she lands
      if (how === 'toy') {
        act.to(joints[1], { rotation: REACH[1] - 9, duration: 0.09, yoyo: true, repeat: 3, ease: 'power1.inOut' }, '<');
        toPose(act, REST, { duration: 0.5, ease: 'power2.inOut' }, '+=0.2');
      } else toPose(act, REST, { duration: 0.35, ease: 'power2.out' }, '<');
    });
  };
  // A box tap that came mid-leap is kept and acted on when she lands.
  const landed = () => {
    if (!wantsBox) return;
    wantsBox = false;
    enterBox();
  };
  const goHome = () => {
    if (mode !== 'away') return;
    leap(null, 'home').then(() => {
      mode = 'home';
      settle();
      landed();
    });
  };
  const awayFor = (sec: number) => {
    mode = 'away';
    homeTimer?.kill();
    homeTimer = gsap.delayedCall(sec, goHome);
  };
  const inRange = (c: Pt) => c.y > 640 && c.x > floor.x0 - 20 && c.x < floor.x1 + 40 && Math.hypot(c.x - headAt().x, c.y - headAt().y) < 820;

  const bat = () => {
    const dir = face;
    const f = floor;
    const x0 = gsap.getProperty(yarn, 'x') as number;
    const target = clamp(x0 + 120 * dir, f.x0 - yarn.offsetLeft, f.x1 - yarn.offsetLeft - yarn.offsetWidth);
    rolling = true;
    gsap.to(yarn, {
      x: target,
      duration: calm ? 0 : 0.8,
      ease: 'power2.out',
      onUpdate: roll,
      onComplete: () => {
        rolling = false;
      },
    });
  };
  const pounce = (el: HTMLElement) => {
    if (mode === 'box' || mode === 'leap') return;
    lastPounce = now();
    wake();
    if (calm) {
      look(centre(el));
      happy(1);
      return;
    }
    leap(centre(el), 'toy').then(() => {
      if (el === mouse) happy(1.2);
      if (el === yarn) bat();
      awayFor(el === yarn ? 1.9 : 1.5);
      landed();
    });
  };

  // The box.
  const enterBox = () => {
    if (!box || mode === 'box') return;
    if (mode === 'leap') {
      wantsBox = true;
      return;
    }
    wake();
    leap(null, 'box').then(() => {
      mode = 'box';
      tailSway(false);
      boxTimer?.kill();
      boxTimer = gsap.delayedCall(9, leaveBox);
    });
  };
  const leaveBox = () => {
    if (mode !== 'box') return;
    boxTimer?.kill();
    leap(null, 'home').then(() => {
      mode = 'home';
      tailSway(true);
      settle();
    });
  };

  // Toys in the hand.
  const roll = () => {
    gsap.set(yarnBody, { rotation: ((gsap.getProperty(yarn, 'x') as number) / (2 * Math.PI * 32)) * 360 });
  };
  const tuftSwing = tuft ? gsap.quickTo(tuft, 'rotation', { duration: 0.5, ease: 'elastic.out(1, 0.4)' }) : null;
  let lastX = 0;
  const bounds = (el: HTMLElement) => ({
    minX: floor.x0 - el.offsetLeft,
    maxX: floor.x1 - el.offsetLeft - el.offsetWidth,
    minY: floor.y0 - el.offsetTop - el.offsetHeight,
    maxY: floor.y1 - el.offsetTop - el.offsetHeight,
  });
  const released = (el: HTMLElement) => {
    dragging = null;
    rolling = false;
    if (mode === 'stalk') mode = atHome() ? 'home' : 'away';
    stalk(false);
    settle();
    if (inRange(centre(el)) && now() - lastPounce > 700) gsap.delayedCall(calm ? 0 : 0.25, () => pounce(el));
  };
  const toyTap = (el: HTMLElement) => {
    wake();
    if (el === mug) return fallen ? restoreMug() : dropMug();
    if (el === yarn) {
      const dir = (gsap.getProperty(yarn, 'x') as number) > 0 ? -1 : 1;
      const b = bounds(yarn);
      rolling = true;
      gsap.to(yarn, {
        x: clamp((gsap.getProperty(yarn, 'x') as number) + 170 * dir, b.minX, b.maxX),
        duration: calm ? 0 : 0.9,
        ease: 'power2.out',
        onUpdate: roll,
        onComplete: () => released(yarn),
      });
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
        settle();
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

  // The mug: slide it along the sill; past the edge, it falls (softly, nothing breaks).
  const mugDrop = () => SILL.floorY - 35 - (mug.offsetTop + mug.offsetHeight / 2);
  let droppedAt = 0;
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
      gsap.delayedCall(calm ? 0 : 0.9, () => {
        watchMug = false;
        happy(1);
      });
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
    gsap.to(mug, {
      x: 0,
      y: 0,
      rotation: 0,
      duration: calm ? 0 : 0.6,
      ease: 'power2.inOut',
      onComplete: () => {
        fallen = false;
        mugDrag.enable();
      },
    });
  };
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
  // Once it's down, the drag is off, so a plain click (not the one that knocked it over) puts it back.
  listen(mug, 'click', () => fallen && now() - droppedAt > 500 && restoreMug());

  // Keyboard: every toy does its thing on Enter or Space.
  const keyAct = (el: HTMLElement, fn: () => void) =>
    listen(el, 'keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      fn();
    });
  for (const el of [mouse, yarn, wand, mug].filter(Boolean) as HTMLElement[]) keyAct(el, () => toyTap(el));

  // Petting her; pester her and she takes herself off to the box.
  const pet = () => {
    wake();
    const t = now();
    pets = pets.filter((p) => t - p < 3000).concat(t);
    if (pets.length >= 5 && box && mode !== 'box') {
      pets = [];
      enterBox();
      return;
    }
    happy(0.9);
    // a couple of kneads, if her paws are free
    if (!calm && mode === 'home' && !fidget?.isActive()) fidget = kneading(2);
  };
  listen(kitten, 'click', pet);
  keyAct(kitten, pet);

  if (box) {
    const boxTap = () => (mode === 'box' ? leaveBox() : enterBox());
    listen(box, 'click', boxTap);
    keyAct(box, boxTap);
  }

  // The window: the branch rustles and she looks up.
  const rustle = () => {
    wake();
    focus = { x: 990, y: 260 };
    focusAt = now();
    if (calm) return;
    gsap.fromTo(branch, { rotation: 0 }, { rotation: 2.4, svgOrigin: '1124 196', duration: 0.16, yoyo: true, repeat: 5, ease: 'sine.inOut' });
  };
  listen(r.window, 'click', rustle);
  keyAct(r.window, rustle);

  // The pointer: she watches it; moving wakes her.
  listen(stage, 'pointermove', (e: PointerEvent) => {
    pointer = toBoard(e.clientX, e.clientY);
    pointerAt = now();
    lastActivity = pointerAt;
    if (mode === 'nap' && pointerAt - napSince > 2500) wake();
  });
  listen(stage, 'pointerleave', () => {
    pointer = null;
  });

  // Typing her name gets a slow blink.
  listen(document, 'keydown', (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.closest('input, textarea, [contenteditable], [role="dialog"]') || e.metaKey || e.ctrlKey)) return;
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-5);
    if (typed !== 'mocha') return;
    typed = '';
    wake();
    if (calm) return happy(1.2);
    gsap
      .timeline()
      .to(eyes, { scaleY: 0.12, duration: 0.45, ease: 'sine.inOut' })
      .to(eyes, { scaleY: 1, duration: 0.45, ease: 'sine.inOut' }, '+=0.5')
      .call(() => happy(1.2));
  });

  // Away for a while? She's moved home and dozed off.
  listen(document, 'visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = now();
      return;
    }
    if (hiddenAt && now() - hiddenAt > 20000 && mode !== 'box') {
      act?.kill();
      homeTimer?.kill();
      face = 1;
      gsap.set(kitten, { x: 0, y: 0, scaleX: 1 });
      gsap.set([tail, body, near, far], { autoAlpha: 1 });
      mode = 'home';
      nap();
    }
  });

  // Nothing runs while the room is off screen.
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) gsap.globalTimeline.resume();
    else gsap.globalTimeline.pause();
  });
  io.observe(stage);

  // One ticker: where she looks, whether she stalks or pounces, when she naps.
  const tick = () => {
    if (!onScreen) return;
    const t = now();
    if (mode !== 'nap' && mode !== 'leap') {
      let target: Pt | null = null;
      if (dragging) target = centre(dragging);
      else if (rolling) target = centre(yarn);
      else if (watchMug) target = centre(mug);
      else if (focus && t - focusAt < 2200) target = focus;
      else if (pointer && t - pointerAt < 4000) target = pointer;
      look(target);
    }
    if (dragging && dragging !== mug && (mode === 'home' || mode === 'away' || mode === 'stalk')) {
      const c = centre(dragging);
      if (inRange(c)) {
        if (mode !== 'stalk') {
          mode = 'stalk';
          homeTimer?.kill();
        }
        stalk(true);
        if (t - lastMove > 480 && t - lastPounce > 1000) pounce(dragging);
      } else if (mode === 'stalk') {
        stalk(false);
        mode = atHome() ? 'home' : 'away';
      }
    }
    if (mode === 'home' && t - lastActivity > (night ? NAP_AFTER_NIGHT : NAP_AFTER)) nap();
  };
  gsap.ticker.add(tick);

  // Start.
  tailSway(true);
  if (!calm) {
    blink();
    fidgetLater();
  }
  settle();
  // She's asleep when you arrive; moving near her, petting her or touching a toy wakes her.
  nap(true);

  return () => {
    gsap.ticker.remove(tick);
    io.disconnect();
    off.forEach((f) => f());
    drags.forEach((d) => d.kill());
    [act, wiggle, homeTimer, boxTimer, happyTimer, zLoop, sway, breath, blinkCall, fidget, fidgetCall].forEach((a) => a?.kill());
    gsap.globalTimeline.resume();
    ctx.revert();
    gsap.set([kitten, mouse, yarn, wand, mug].filter(Boolean), { clearProps: 'transform' });
  };
}
