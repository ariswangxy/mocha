/**
 * The landing page's first screen: one painted room the kitten lives in (web only).
 *
 * The room paints at once as a still picture (roomArt.web.tsx); the part that makes it playable
 * (play.web.ts, with GSAP) loads after that first paint, so neither the first paint nor the
 * signed-in app waits for it. If it fails to load, the room stays a still picture and says so in
 * the console. Every object is a real button: a hand can drag the toys, a keyboard can press them.
 *
 * The camera: the room is a 1600 × 900 board scaled into the stage. Wide screens see all of it,
 * the floor kept at the bottom; a phone sees the window and the kitten, square, under the copy.
 * The time of day (the visitor's own clock) sets the window: day, golden hour, or night, when
 * she's asleep.
 *
 * `engine` is for the kitten lab (/lab) only: 'hybrid' draws her with Rive (playHybrid.web.ts)
 * and leaves the room to GSAP; 'unified' draws her, her toys and the box in one canvas in the
 * room's own coordinates (lab/unified). The landing page uses the default, the GSAP room.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useReduceMotion } from '@/lib/reduceMotion';
import { BOARD, HOME, VIEW, Backdrop, BoxFront, Kitten, Mouse, Mug, Note, Wand, Yarn } from './roomArt.web';

type Phase = 'day' | 'golden' | 'night';
function phaseNow(): Phase {
  const h = new Date().getHours();
  if (h >= 20 || h < 6) return 'night';
  if (h >= 17 || h < 8) return 'golden';
  return 'day';
}

const NOTE = { when: 'Tonight, 7 PM', what: 'Sit with her by the bed again' };

export function Room({
  copy,
  conversation,
  narrow,
  engine = 'gsap',
  onStart,
}: {
  copy: ReactNode;
  conversation: ReactNode;
  narrow: boolean;
  engine?: 'gsap' | 'hybrid' | 'unified';
  onStart?: () => void;
}) {
  const calm = useReduceMotion();
  const [phase] = useState(phaseNow);
  const stage = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const kitten = useRef<HTMLButtonElement>(null);
  const mouse = useRef<HTMLButtonElement>(null);
  const yarn = useRef<HTMLButtonElement>(null);
  const wand = useRef<HTMLButtonElement>(null);
  const mug = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLButtonElement>(null);
  const win = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<{ top: number; right: number } | null>(null);

  // The camera, refitted whenever the stage changes size.
  useLayoutEffect(() => {
    const v = view.current;
    const w = world.current;
    if (!v || !w) return;
    const fit = () => {
      const W = v.clientWidth;
      const H = v.clientHeight;
      let s: number;
      let ox: number;
      let oy: number;
      if (narrow) {
        const f = VIEW.narrow;
        s = W / f.w;
        ox = -f.x * s;
        oy = -f.y * s;
      } else {
        // Fit the height, but always show at least the box-to-fridge span; the floor stays at the bottom.
        s = Math.min(H / BOARD.h, W / 1250);
        ox = (W - BOARD.w * s) / 2;
        oy = H - BOARD.h * s;
      }
      w.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(v);
    return () => ro.disconnect();
  }, [narrow]);

  // Make it playable once it has painted.
  useEffect(() => {
    let alive = true;
    let stop: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      (engine === 'hybrid' ? import('./playHybrid.web') : engine === 'unified' ? import('@/components/lab/unified/play.web') : import('./play.web'))
        .then(({ startRoom }) => {
          const backdrop = world.current?.querySelector('.room-backdrop') as SVGSVGElement | null;
          if (!alive || !stage.current || !world.current || !backdrop || !kitten.current || !mouse.current || !yarn.current || !mug.current || !win.current) return;
          stop = startRoom({
            stage: stage.current,
            world: world.current,
            backdrop,
            kitten: kitten.current,
            mouse: mouse.current,
            yarn: yarn.current,
            wand: wand.current,
            mug: mug.current,
            box: box.current,
            window: win.current,
            narrow,
            calm,
            night: phase === 'night',
          });
          onStart?.();
        })
        .catch((e) => console.warn("The room couldn't start; it stays a still picture.", e));
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      stop?.();
    };
    // onStart is a report, not an input: a new callback doesn't restart the room
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrow, calm, phase, engine]);

  // Mocha's note opens beside the fridge; Escape or a click elsewhere closes it.
  const toggleNote = () => {
    if (open) return setOpen(null);
    const st = stage.current?.getBoundingClientRect();
    const n = note.current?.getBoundingClientRect();
    if (!st || !n) return;
    setOpen({ top: Math.max(16, Math.min(n.top - st.top - 60, st.height - 400)), right: Math.max(16, st.right - n.left + 18) });
  };
  useEffect(() => {
    if (!open) return;
    card.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(null);
      note.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (card.current?.contains(t) || note.current?.contains(t)) return;
      setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const home = HOME[narrow ? 'narrow' : 'wide'];
  const at = (k: string) => ({ left: home[k].x, top: home[k].y, width: home[k].w, height: home[k].h });

  return (
    <section ref={stage} className={`lp-room is-${phase}${engine === 'unified' ? ' engine-unified' : ''}`} aria-labelledby="lp-title">
      <div className="lp-room-copy">{copy}</div>
      <div ref={view} className="room-view">
        <div ref={world} className="room-world">
          <Backdrop />
          <button ref={win} type="button" className="room-thing room-window" style={at('window')} aria-label="The window" />
          {!narrow ? (
            <button
              ref={note}
              type="button"
              className="room-thing room-note"
              style={at('note')}
              aria-expanded={!!open}
              aria-controls="room-note-card"
              aria-label={`Mocha's note on the fridge: ${NOTE.when}, ${NOTE.what.toLowerCase()}. Open the conversation`}
              onClick={toggleNote}
            >
              <Note when={NOTE.when} what={NOTE.what} />
            </button>
          ) : null}
          <button ref={mug} type="button" className="room-thing room-toy" style={at('mug')} aria-label="A mug on the windowsill. Slide it to the edge">
            <Mug />
          </button>
          {engine === 'unified' ? <canvas className="room-canvas" aria-hidden="true" /> : null}
          <button ref={mouse} type="button" className="room-thing room-toy" style={at('mouse')} aria-label="A toy mouse. Drag it, or press to nudge it">
            <Mouse />
          </button>
          <button ref={kitten} type="button" className="room-thing room-kitten" style={at('kitten')} aria-label="The kitten. Pet her">
            <Kitten />
            {engine === 'hybrid' ? <canvas className="room-rive" aria-hidden="true" /> : null}
          </button>
          {!narrow ? (
            <button ref={box} type="button" className="room-thing room-box" style={at('box')} aria-label="A cardboard box. Invite her in">
              <BoxFront />
            </button>
          ) : null}
          <button ref={yarn} type="button" className="room-thing room-toy" style={at('yarn')} aria-label="A ball of yarn. Throw it, or press to roll it">
            <Yarn />
          </button>
          {!narrow ? (
            <button ref={wand} type="button" className="room-thing room-toy" style={at('wand')} aria-label="A feather wand. Drag it, or press to wiggle it">
              <Wand />
            </button>
          ) : null}
          <div className="room-tint" aria-hidden="true" />
        </div>
      </div>
      {open ? (
        <div ref={card} id="room-note-card" className="room-card" role="region" aria-label="Mocha's note" style={{ top: open.top, right: open.right }}>
          <span className="room-card-magnet" aria-hidden="true" />
          {conversation}
        </div>
      ) : null}
    </section>
  );
}

export const ROOM_CSS = `
.lp-room { position: relative; height: calc(100vh - 84px); min-height: 600px; margin: 0 calc(50% - 50vw); overflow: hidden; }
.lp-room-copy { position: relative; z-index: 2; pointer-events: none; max-width: min(580px, 42vw); padding-top: clamp(32px, 8vh, 96px); margin-left: max(clamp(20px, 4vw, 56px), calc((100vw - 1280px) / 2 + clamp(20px, 4vw, 56px))); }
.lp-room-copy button, .lp-room-copy a, .lp-room-copy p, .lp-room-copy h1 { pointer-events: auto; }
.lp-room-copy .lp-h1 { font-size: clamp(48px, 5vw, 76px); }
.room-view { position: absolute; inset: 0; overflow: hidden; }
.room-world { position: absolute; left: 0; top: 0; width: ${BOARD.w}px; height: ${BOARD.h}px; transform-origin: 0 0; }
.room-backdrop { position: absolute; left: 0; top: 0; display: block; overflow: visible; }
.room-thing { position: absolute; display: block; margin: 0; padding: 0; border: 0; background: none; color: inherit; border-radius: 18px; pointer-events: none; -webkit-tap-highlight-color: transparent; }
.room-thing > svg { display: block; overflow: visible; }
.room-thing > svg * { pointer-events: visiblePainted; }
.room-thing:focus-visible { outline: 3px solid #382219; outline-offset: 6px; }
.room-kitten, .room-box, .room-note { cursor: pointer; }
.room-toy { cursor: grab; will-change: transform; }
.room-kitten, .room-kitten > svg { will-change: transform; }
.room-rive { position: absolute; left: 0; top: 0; width: 100%; height: 100%; visibility: hidden; pointer-events: none; will-change: transform; }
.room-kitten.is-boxed :is(.k-tail, .k-body, .k-near, .k-far, .k-loaf) { visibility: hidden; }
.room-canvas { position: absolute; display: block; pointer-events: none; }
.engine-unified.unified-ready .room-kitten { pointer-events: auto; border-radius: 40%; will-change: auto; }
.engine-unified.unified-ready .room-kitten > svg { visibility: hidden; }
.engine-unified.unified-ready .room-world > .room-toy:not([aria-label^="A mug"]) > svg, .engine-unified.unified-ready .room-box > svg { opacity: 0; }
.room-window { pointer-events: auto; cursor: pointer; border-radius: 12px; }
.room-note-text { display: flex; flex-direction: column; gap: 6px; font-family: DMSans_400Regular, system-ui, sans-serif; color: #382219; text-align: left; }
.room-note-time { font-family: DMSans_500Medium, system-ui, sans-serif; font-size: 13px; color: #95561F; letter-spacing: 0.01em; }
.room-note-what { font-family: Fraunces_400Regular, Georgia, serif; font-size: 19px; line-height: 1.15; }
.room-note-from { margin-top: 2px; font-size: 12px; color: #6E5649; }
.room-note:hover .room-magnet { transform: translateY(-1px); }
.room-magnet { transition: transform 160ms ease; }
.room-tint { display: none; position: absolute; inset: -1000px; pointer-events: none; }
.is-golden .room-tint { display: block; background: rgba(255, 170, 90, 0.07); }
.is-golden .room-sky { fill: #F7DDB4; }
.is-golden .room-sun { fill: #FFD49A; opacity: 0.75; }
.is-night .room-tint { display: block; background: rgba(60, 48, 84, 0.06); }
.is-night .room-sky { fill: #46405A; }
.is-night .room-sun, .is-night .room-cloud, .is-night .room-glare { opacity: 0; }
.is-night .room-moon { opacity: 1; }
.room-card { position: absolute; z-index: 3; width: min(460px, 42vw); background: #FFFFFF; border-radius: 10px; padding: 30px 26px 22px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 22px 44px -22px rgba(56, 34, 25, 0.38), 0 2px 6px rgba(56, 34, 25, 0.08); transform-origin: 100% 30%; animation: room-card-in 280ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.room-card-magnet { position: absolute; top: -12px; left: 50%; width: 26px; height: 26px; margin-left: -13px; border-radius: 999px; background: #C47A3D; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18), 0 3px 6px rgba(46, 33, 26, 0.3); }
@keyframes room-card-in { from { opacity: 0; transform: translateX(14px) scale(0.96) rotate(1.5deg); } to { opacity: 1; transform: none; } }
@media (max-width: 899px) {
  .lp-room { height: auto; min-height: 0; overflow: visible; }
  .lp-room-copy { max-width: none; margin: 0; padding: 12px clamp(20px, 4vw, 56px) 8px; }
  .room-view { position: relative; inset: auto; aspect-ratio: 1; max-height: 74vh; }
}
@media (prefers-reduced-motion: reduce) {
  .room-card { animation: room-fade 160ms ease both; }
  .room-magnet { transition: none; }
  @keyframes room-fade { from { opacity: 0; } to { opacity: 1; } }
}
`;
