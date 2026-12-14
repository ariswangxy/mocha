/**
 * EXPERIMENT (the kitten lab, /lab): the room, playable, with Mocha drawn and animated by Rive.
 * Not used by the landing page, which runs play.web.ts.
 *
 * The split: Rive owns her body (the rig, the meshes, her face, every idle, reaction and pose:
 * frontend/rive/kitten-bare). GSAP owns the room, as in play.web.ts: the toys in the hand, where
 * she is (leaps, which way she faces, squash and stretch on her layer), the mug, the box, the
 * window, and when things happen. The page talks to her through her view model:
 *
 *   asleep, calm, stalk, airborne, boxed   booleans: what she's doing
 *   lookX, lookY                           -1..1: where she looks (eyes and head)
 *   pet, happy, pat, startle, slowBlink    triggers: one reaction each
 *
 * Until the Rive file is in, her layer shows the painted still (the same <Kitten/> the landing
 * page paints first), and the room already plays around her; what she should be doing is kept
 * and handed over when Rive starts. If Rive can't load, she stays the still picture.
 *
 * Everything here that isn't about her body is play.web.ts's, unchanged in behaviour.
 */
import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { Alignment, Fit, Layout, Rive, RuntimeLoader, type ViewModelInstance } from '@rive-app/canvas-lite';
import { FLOOR, KITTEN, LEGS, SILL } from './roomArt.web';
import type { RoomRefs } from './play.web';

gsap.registerPlugin(Draggable, InertiaPlugin);

/** Where the lab serves the Rive file and the runtime's wasm from (frontend/public/kitten-lab). */
export const RIVE_SRC = '/kitten-lab/mocha.riv';
const RIVE_WASM = '/kitten-lab/rive.wasm';

type Pt = { x: number; y: number };
type Mode = 'home' | 'stalk' | 'leap' | 'away' | 'box' | 'nap';
type Flags = { asleep: boolean; calm: boolean; stalk: boolean; airborne: boolean; boxed: boolean };
type Trigger = 'pet' | 'happy' | 'pat' | 'startle' | 'slowBlink';
/** What the lab hears about loading: dispatched on the stage as `rive-kitten`. */
export type RiveKittenEvent = { phase: 'loading' | 'loaded' | 'first-frame' | 'error'; at: number; message?: string };

const S = KITTEN.s;
const KW = KITTEN.vb.w * S;
const lx = (x: number) => (x - KITTEN.vb.x) * S;
const ly = (y: number) => (y - KITTEN.vb.y) * S;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const BOX_HEAD = { x: 268, y: 606 };
const NAP_AFTER = 20000;
const NAP_AFTER_NIGHT = 7000;

export function startRoom(r: RoomRefs): () => void {
  const { stage, world, backdrop, kitten, mouse, yarn, wand, mug, box, narrow, calm, night } = r;
  const floor = narrow ? FLOOR.narrow : FLOOR.wide;
  const still = kitten.querySelector('svg') as SVGSVGElement;
  const canvas = kitten.querySelector('canvas') as HTMLCanvasElement;
  // Squash, stretch and the startle hop move her layer (the still and the canvas both, so they
  // agree before Rive takes over); her body inside it is Rive's.
  const art = [still, canvas];
  const branch = backdrop.querySelector('.room-branch') as SVGGElement;
  const yarnBody = yarn.querySelector('.toy-body') as SVGGElement;
  const tuft = wand?.querySelector('.wand-tuft') as SVGGElement | undefined;
  const report = (e: RiveKittenEvent) => stage.dispatchEvent(new CustomEvent('rive-kitten', { detail: e, bubbles: true }));

  // ---- her, in Rive ----
  const want: Flags = { asleep: true, calm, stalk: false, airborne: false, boxed: false };
  const gaze = { x: 0, y: 0 };
  let vm: ViewModelInstance | null = null;
  let alive = true;
  const setFlag = (k: keyof Flags, v: boolean) => {
    if (want[k] === v) return;
    want[k] = v;
    // in the box only her head can be touched, as only her head shows
    if (k === 'boxed') kitten.classList.toggle('is-boxed', v);
    const p = vm?.boolean(k);
    if (p) p.value = v;
  };
  const fire = (k: Trigger) => vm?.trigger(k)?.trigger();
  const pushGaze = () => {
    const x = vm?.number('lookX');
    const y = vm?.number('lookY');
    if (x) x.value = gaze.x;
    if (y) y.value = gaze.y;
  };
  // Her eyes and head ease to what she's looking at; Rive draws it, GSAP smooths the input.
  const gazeX = gsap.quickTo(gaze, 'x', { duration: 0.3, ease: 'power3', onUpdate: pushGaze });
  const gazeY = gsap.quickTo(gaze, 'y', { duration: 0.3, ease: 'power3', onUpdate: pushGaze });

  report({ phase: 'loading', at: performance.now() });
  RuntimeLoader.setWasmUrl(RIVE_WASM);
  let rive: Rive | null = null;
  const fail = (message: string) => {
    console.warn(`The kitten's Rive file couldn't load; she stays a still picture. ${message}`);
    report({ phase: 'error', at: performance.now(), message });
  };
  const begin = (buffer: ArrayBuffer) => {
    const rv: Rive = new Rive({
      buffer,
      canvas,
      artboard: 'Mocha',
      stateMachine: 'Mocha',
      autoplay: true,
      autoBind: true,
      // Her layer's box is the artboard's box, so she lands exactly where the still is painted.
      layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
      // The page handles every pointer; scrolling over her on a phone still scrolls.
      shouldDisableRiveListeners: true,
      isTouchScrollEnabled: true,
      enablePerfMarks: true,
      onLoad: () => {
        if (!alive) return;
        rv.resizeDrawingSurfaceToCanvas();
        vm = rv.viewModelInstance;
        for (const k of Object.keys(want) as (keyof Flags)[]) {
          const p = vm?.boolean(k);
          if (p) p.value = want[k];
        }
        pushGaze();
        report({ phase: 'loaded', at: performance.now() });
        // Swap the still for her once Rive has drawn a frame.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (!alive) return;
            canvas.style.visibility = 'visible';
            // the still stays, unseen, as what a hand or a pointer touches
            still.style.opacity = '0';
            report({ phase: 'first-frame', at: performance.now() });
          }),
        );
      },
      onLoadError: () => fail('The runtime could not read it.'),
    });
    rive = rv;
  };
  // Fetched first, so a missing file (a dev server answers with its HTML page) is told apart
  // from a broken one, and never reaches the runtime.
  fetch(RIVE_SRC)
    .then((res) => {
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || type.includes('text/html')) throw new Error(`No file at ${RIVE_SRC}.`);
      return res.arrayBuffer();
    })
    .then((buf) => alive && begin(buf))
    .catch((e: Error) => alive && fail(e.message));
  // The drawing surface follows her layer's size on screen (the camera scales the whole room).
  const ro = new ResizeObserver(() => vm && rive?.resizeDrawingSurfaceToCanvas());
  ro.observe(stage);

  // ---- the room (play.web.ts) ----
  let mode: Mode = 'home';
  let face = 1;
  let act: gsap.core.Timeline | null = null;
  let homeTimer: gsap.core.Tween | null = null;
  let boxTimer: gsap.core.Tween | null = null;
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
  const later: gsap.core.Tween[] = [];
  const listen = (el: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(type, fn, opts);
    off.push(() => el.removeEventListener(type, fn, opts));
  };

  const ctx = gsap.context(() => {
    gsap.set(kitten, { transformOrigin: '50% 86%' });
    gsap.set(art, { transformOrigin: '50% 86%', force3D: true });
    gsap.set(yarnBody, { svgOrigin: '452 742' });
    if (tuft) gsap.set(tuft, { svgOrigin: '470 848' });
    gsap.set(mug, { transformOrigin: '50% 50%' });
  }, stage);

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

  // Where she looks, as -1..1 each way (her own left-right: the layer may be flipped).
  const aim = (x: number, y: number) => {
    if (Math.abs(x - gaze.x) > 0.02) gazeX(x);
    if (Math.abs(y - gaze.y) > 0.02) gazeY(y);
  };
  const look = (t: Pt | null) => {
    if (calm || !t) return aim(0, 0);
    const h = headAt();
    const dx = (t.x - h.x) * face;
    const dy = t.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    const close = Math.min(1, d / 90);
    aim(clamp((dx / d) * close, -1, 1), clamp((dy / d) * close * (dx > -40 ? 1 : 0.6), -1, 1));
  };

  // Moods: Rive plays them; these only say when.
  const happy = () => mode !== 'nap' && fire('happy');
  const startle = () => {
    if (!calm) gsap.fromTo(art, { y: 0 }, { y: -13, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 });
    fire('startle');
  };
  const stalk = (on: boolean) => {
    if (!calm) setFlag('stalk', on);
  };
  const nap = () => {
    if (mode === 'leap' || mode === 'box') return;
    act?.kill();
    stalk(false);
    mode = 'nap';
    napSince = now();
    aim(0, 0);
    setFlag('asleep', true);
  };
  const wake = () => {
    lastActivity = now();
    if (mode !== 'nap') return;
    mode = atHome() ? 'home' : 'away';
    setFlag('asleep', false);
  };

  // Leaps: GSAP carries her layer through the air; Rive unfolds her paws and lands her.
  const leap = (to: Pt | null, how: 'toy' | 'box' | 'home'): Promise<void> => {
    act?.kill();
    homeTimer?.kill();
    stalk(false);
    const fromBox = mode === 'box';
    mode = 'leap';
    const p = kPos();
    const centreX = KITTEN.left + p.x + KW / 2;
    const nextFace = how === 'home' ? 1 : how === 'box' ? -1 : to!.x < centreX - 30 ? -1 : 1;
    let nx = 0;
    let ny = 0;
    if (how === 'box') {
      nx = BOX_HEAD.x - KITTEN.left - (nextFace > 0 ? lx(472) : KW - lx(472));
      ny = BOX_HEAD.y - KITTEN.top - ly(272);
    } else if (how === 'toy') {
      const [tx, ty] = LEGS.near.T;
      nx = to!.x - KITTEN.left - (nextFace > 0 ? lx(tx) : KW - lx(tx));
      ny = clamp(to!.y - KITTEN.top - ly(ty), -30, 150);
    }
    if (calm) {
      face = nextFace;
      gsap.set(kitten, { x: nx, y: ny, scaleX: nextFace });
      setFlag('boxed', how === 'box');
      return Promise.resolve();
    }
    const dist = Math.hypot(nx - p.x, ny - p.y);
    const dur = clamp(0.36 + dist / 1500, 0.42, 0.85);
    const peak = Math.min(p.y, ny) - clamp(dist * 0.22, 50, 150);
    return new Promise((done) => {
      act = gsap.timeline();
      act.to(art, { scaleY: 0.92, scaleX: 1.04, duration: 0.14, ease: 'power2.out' });
      if (fromBox) act.call(() => setFlag('boxed', false));
      act
        .call(() => {
          face = nextFace;
          setFlag('airborne', true);
        })
        .set(kitten, { scaleX: nextFace })
        .addLabel('air')
        .to(kitten, { x: nx, duration: dur, ease: 'power1.inOut' }, 'air')
        .to(kitten, { keyframes: [{ y: peak, duration: dur * 0.5, ease: 'power2.out' }, { y: ny, duration: dur * 0.5, ease: 'power2.in' }] }, 'air')
        .to(art, { scaleY: 1.03, scaleX: 1.06, duration: dur * 0.45, ease: 'power1.out' }, 'air');
      if (how === 'box') act.call(() => setFlag('boxed', true), [], `air+=${dur * 0.8}`);
      act
        .call(() => {
          // on a toy: pat pat (Rive), anywhere else her paws fold as she lands
          if (how === 'toy') fire('pat');
          setFlag('airborne', false);
        })
        .to(art, { scaleY: 0.94, scaleX: 1.03, duration: 0.09, ease: 'power2.out' })
        .call(done)
        .to(art, { scaleY: 1, scaleX: 1, duration: 0.26, ease: 'power3.out' });
    });
  };
  const landed = () => {
    if (!wantsBox) return;
    wantsBox = false;
    enterBox();
  };
  const goHome = () => {
    if (mode !== 'away') return;
    leap(null, 'home').then(() => {
      mode = 'home';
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
      happy();
      return;
    }
    leap(centre(el), 'toy').then(() => {
      if (el === yarn) bat();
      awayFor(el === yarn ? 1.9 : 1.5);
      landed();
    });
  };

  const enterBox = () => {
    if (!box || mode === 'box') return;
    if (mode === 'leap') {
      wantsBox = true;
      return;
    }
    wake();
    leap(null, 'box').then(() => {
      mode = 'box';
      boxTimer?.kill();
      boxTimer = gsap.delayedCall(9, leaveBox);
    });
  };
  const leaveBox = () => {
    if (mode !== 'box') return;
    boxTimer?.kill();
    leap(null, 'home').then(() => {
      mode = 'home';
    });
  };

  // Toys in the hand (as play.web.ts).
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
    if (inRange(centre(el)) && now() - lastPounce > 700) later.push(gsap.delayedCall(calm ? 0 : 0.25, () => pounce(el)));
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

  // The mug (as play.web.ts).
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
      later.push(
        gsap.delayedCall(calm ? 0 : 0.9, () => {
          watchMug = false;
          happy();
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
  listen(mug, 'click', () => fallen && now() - droppedAt > 500 && restoreMug());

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
    fire('pet');
  };
  listen(kitten, 'click', pet);
  keyAct(kitten, pet);

  if (box) {
    const boxTap = () => (mode === 'box' ? leaveBox() : enterBox());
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
    if (calm) return happy();
    fire('slowBlink');
    later.push(gsap.delayedCall(1.5, happy));
  });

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
      setFlag('airborne', false);
      setFlag('boxed', false);
      mode = 'home';
      nap();
    }
  });

  // Nothing runs while the room is off screen: GSAP's clock, and Rive's.
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) {
      gsap.globalTimeline.resume();
      rive?.play();
    } else {
      gsap.globalTimeline.pause();
      rive?.pause();
    }
  });
  io.observe(stage);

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

  // She's asleep when you arrive (Rive starts her in the loaf).
  mode = 'nap';
  napSince = now();

  return () => {
    alive = false;
    gsap.ticker.remove(tick);
    io.disconnect();
    ro.disconnect();
    off.forEach((f) => f());
    drags.forEach((d) => d.kill());
    [act, homeTimer, boxTimer, ...later].forEach((a) => a?.kill());
    gsap.killTweensOf(gaze);
    gsap.globalTimeline.resume();
    ctx.revert();
    gsap.set([kitten, mouse, yarn, wand, mug, ...art].filter(Boolean), { clearProps: 'transform' });
    rive?.cleanup();
    canvas.style.visibility = 'hidden';
    still.style.opacity = '';
    kitten.classList.remove('is-boxed');
  };
}
