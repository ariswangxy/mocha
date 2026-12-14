/**
 * EXPERIMENT (kitten lab): her poses and moves side by side, for reviewing her anatomy.
 * Opened with /lab?view=unified&poses=1. Each cell is the live rig, animated: breathing, blinking,
 * walking over a floor whose marks scroll with her stride (a planted paw should stay on its mark),
 * and turning round.
 */
import { ANCHOR, POSTURES, STRIDE, drawCat, RIGHT, type View, neutralFeet, restingPose, solve, walk, type CatArt, type Feet, type Pose, type Vec } from './cat';
import { catArt } from './art';

type Cell = { name: string; note: string; pose: Partial<Pose>; walk?: number; reach?: boolean; perch?: number; turn?: boolean; wiggle?: boolean; knead?: boolean };
const CELLS: Cell[] = [
  { name: 'Asleep', note: 'the painting itself', pose: POSTURES.sleep },
  { name: 'Curled up', note: 'back rounded, tail tucked in', pose: POSTURES.curl },
  { name: 'Lying, awake', note: 'kneading', pose: POSTURES.lie, knead: true },
  { name: 'Standing', note: 'weight on four legs', pose: POSTURES.stand },
  { name: 'Walking', note: 'paws stay on their marks', pose: POSTURES.stand, walk: 70 },
  { name: 'Stalking', note: 'low creep', pose: POSTURES.stalk, walk: 34 },
  { name: 'Crouched', note: 'the wiggle before a pounce', pose: POSTURES.crouch, wiggle: true },
  { name: 'Leaping', note: 'stretched out, paws reaching', pose: POSTURES.air, reach: true },
  { name: 'Sitting', note: 'on her haunches', pose: POSTURES.sit },
  { name: 'Peeking', note: 'paws up on the box’s edge', pose: POSTURES.peek, perch: 132 },
  { name: 'Stretching', note: 'the long bow on waking', pose: POSTURES.bow },
  { name: 'Turning', note: 'head first, body follows', pose: POSTURES.stand, turn: true },
];

export function startGallery(still: SVGSVGElement, defs: string): () => void {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '50', background: '#FBF3E6' });
  canvas.setAttribute('aria-label', 'Her poses');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  let art: CatArt | null = null;
  let raf = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const t0 = performance.now();
  // ?speed=0.1 slows everything down, to look at a move frame by frame
  const speed = Number(new URLSearchParams(window.location.search).get('speed') ?? 1) || 1;

  const only = new URLSearchParams(window.location.search).get('only');
  const cells = only ? CELLS.filter((c) => only.split(',').some((o) => c.name.toLowerCase().startsWith(o.toLowerCase()))) : CELLS;
  const frame = () => {
    raf = requestAnimationFrame(frame);
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr);
    if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!art) return;
    const cols = cells.length < 4 ? cells.length : W > 900 ? 4 : 2;
    const cw = W / cols;
    const ch = Math.min(cw * 0.78, H / Math.ceil(cells.length / cols));
    const s = Math.min(cw / 520, ch / 330);
    const time = ((performance.now() - t0) / 1000) * speed;
    cells.forEach((cell, i) => {
      const cx = (i % cols) * cw;
      const cy = Math.floor(i / cols) * ch;
      const groundY = cy + ch - 34;
      const p: Pose = { ...restingPose(), ...cell.pose, blink: (time + i * 0.7) % 4.2 < 0.12 ? 0.1 : 1, pupil: 1 } as Pose;
      if (cell.wiggle) p.wiggle = 1;
      if (cell.knead) p.knead = 0.5 + 0.5 * Math.sin(time * 3);
      p.lift += Math.sin(time * 4.2) * 0.6;
      let view: View = RIGHT;
      if (cell.turn) {
        // round and back every 3.2 s, each turn as long as hers in the room (0.34 s, eased)
        const u = (time % 3.2) / 1.6;
        const half = u < 1 ? 1 : -1;
        const prog = Math.min(1, (u % 1) / (0.34 / 1.6));
        const e = 0.5 - 0.5 * Math.cos(Math.PI * prog);
        const k = half * (1 - 2 * e);
        const goal = (-half) as 1 | -1;
        view = { k, head: Math.abs(k) < 0.6 || Math.sign(k) === goal ? goal : (half as 1 | -1) };
        p.lift -= (1 - Math.abs(k)) * 7;
      }
      const feet: Feet = neutralFeet(p, time);
      let sway;
      let travel = 0;
      if (cell.walk) {
        travel = time * cell.walk;
        sway = walk(feet, travel / STRIDE, 1, cell.walk < 50 ? 8 : 13);
      }
      if (cell.reach) {
        const m = (v: Vec, d: Vec): Vec => [v[0] + d[0], v[1] + d[1]];
        feet.fore.near = m(feet.fore.near, [70, -58]);
        feet.fore.far = m(feet.fore.far, [52, -50]);
        feet.hind.near = m(feet.hind.near, [-66, -26]);
        feet.hind.far = m(feet.hind.far, [-62, -22]);
      }
      if (cell.perch) {
        // forepaws up on an edge `perch` above the floor, a little ahead of her chest
        const x = feet.fore.near[0] + 18;
        feet.fore.near = [x, ANCHOR[1] - cell.perch];
        feet.fore.far = [x - 14, ANCHOR[1] - cell.perch + 2];
      }
      const kn = p.knead;
      const paws = [Math.sin(time * 9) * 4 * kn, Math.sin(time * 9) * -14 * kn, Math.sin(time * 9) * 16 * kn];
      const solved = solve(p, feet, 0, time, paws, sway);
      // the floor, its marks moving back under her as she walks
      ctx.strokeStyle = 'rgba(56,34,25,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 16, groundY);
      ctx.lineTo(cx + cw - 16, groundY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56,34,25,0.35)';
      const gap = 40 * s;
      const off = (((-travel * s) % gap) + gap) % gap;
      for (let x = cx + 16 + off; x < cx + cw - 16; x += gap) ctx.fillRect(x, groundY + 2, 1.5, 6);
      // her
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx, cy, cw, ch);
      ctx.clip();
      ctx.translate(cx + cw / 2, groundY);
      ctx.scale(s, s);
      ctx.translate(-ANCHOR[0], -ANCHOR[1]);
      drawCat(ctx, art!, p, solved, [0, 0], time, view);
      ctx.restore();
      ctx.fillStyle = '#382219';
      ctx.font = '600 14px DMSans_500Medium, system-ui, sans-serif';
      ctx.fillText(cell.name, cx + 16, cy + 22);
      ctx.fillStyle = '#7A5A49';
      ctx.font = '12px DMSans_400Regular, system-ui, sans-serif';
      ctx.fillText(cell.note, cx + 16, cy + 40);
    });
  };
  catArt(still, defs, 2.4 * dpr * 0.5)
    .then((a) => {
      art = a;
      document.documentElement.dataset.gallery = 'ready';
    })
    .catch((e) => console.warn('The pose gallery could not paint her', e));
  frame();
  return () => {
    cancelAnimationFrame(raf);
    canvas.remove();
  };
}
