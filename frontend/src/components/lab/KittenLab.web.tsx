/**
 * The kitten lab (web, /lab, only with EXPO_PUBLIC_LAB=1): today's room kitten (an SVG puppet
 * animated by GSAP) beside the hybrid (her body in Rive, the room still GSAP), in the same room,
 * with what each costs to load and to run. An experiment: the landing page doesn't use it.
 *
 * Both rooms share one main thread, so the frame meter measures the page. For a fair number,
 * show one at a time (?view=gsap or ?view=hybrid).
 */
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { FontGate } from '@/lib/fonts';
import { Room, ROOM_CSS } from '@/components/landing/Room.web';
import type { RiveKittenEvent } from '@/components/landing/playHybrid.web';
import type { UnifiedEvent } from './unified/play.web';

type Engine = 'gsap' | 'hybrid' | 'unified';
type View = 'both' | Engine;
type Framing = 'desktop' | 'phone';

const FONTS = { DMSans_400Regular, DMSans_500Medium, Fraunces_400Regular };
const PAPER = '#FFF9F0';

function fromQuery(): { view: View; framing: Framing } {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const view = q.get('view');
  return {
    view: view === 'gsap' || view === 'hybrid' || view === 'unified' ? view : 'both',
    framing: q.get('frame') === 'phone' ? 'phone' : 'desktop',
  };
}

export function KittenLab() {
  return (
    <FontGate fonts={FONTS} ground={PAPER}>
      <LabPage />
    </FontGate>
  );
}

function LabPage() {
  const small = useWindowDimensions().width < 900;
  const [{ view, framing }, setSettings] = useState(fromQuery);
  const set = (next: Partial<{ view: View; framing: Framing }>) => {
    const s = { view, framing, ...next };
    setSettings(s);
    const q = new URLSearchParams();
    if (s.view !== 'both') q.set('view', s.view);
    if (s.framing !== 'desktop') q.set('frame', s.framing);
    window.history.replaceState(null, '', `/lab${q.size ? `?${q}` : ''}`);
  };
  // On a phone the two never share the screen: one at a time, framed as the phone sees it.
  const one: Engine = view === 'both' ? 'unified' : view;
  const shown: Engine[] = small ? [one] : view === 'both' ? ['gsap', 'unified'] : [view];
  const phone = small || framing === 'phone';

  return (
    <div className="lab">
      <style>{CSS}</style>
      <header className="lab-head">
        <div>
          <p className="lab-eyebrow">Kitten lab · experiment</p>
          <h1 className="lab-title">Mocha in her room, three ways</h1>
          <p className="lab-lead">
            Today&rsquo;s GSAP puppet; Rive drawing her body while GSAP runs the room; and one world, where she, her toys and the box
            share a canvas and the room&rsquo;s coordinates, and her body is solved against what she touches. The landing page is
            unchanged.
          </p>
        </div>
        <div className="lab-controls">
          <Segmented
            label="Show"
            value={small ? one : view}
            options={
              small
                ? [['gsap', 'GSAP'], ['hybrid', 'Rive'], ['unified', 'One world']]
                : [['both', 'GSAP beside one world'], ['gsap', 'GSAP'], ['hybrid', 'Rive + GSAP'], ['unified', 'One world']]
            }
            onChange={(v) => set({ view: v as View })}
          />
          {!small ? (
            <Segmented
              label="Framing"
              value={framing}
              options={[['desktop', 'Desktop'], ['phone', 'Phone']]}
              onChange={(v) => set({ framing: v as Framing })}
            />
          ) : null}
        </div>
      </header>

      <FrameMeter shared={shown.length > 1} />

      <div className={`lab-panes${shown.length > 1 ? ' is-two' : ''}`}>
        {shown.map((engine) => (
          <Pane key={`${engine}-${phone}`} engine={engine} phone={phone} />
        ))}
      </div>

      <section className="lab-try" aria-labelledby="lab-try-title">
        <h2 id="lab-try-title" className="lab-h2">Things to try in either room</h2>
        <ul>
          <li>She starts asleep. Move the pointer near her to wake her.</li>
          <li>Drag the toy mouse close to her and hold it still: she stalks, then pounces.</li>
          <li>Click her to pet her. Click the box, or pet her five times quickly, and she climbs into it.</li>
          <li>Slide the mug off the windowsill. Type “mocha” for a slow blink.</li>
          <li>Leave her alone for 20 seconds and she settles back into a loaf.</li>
        </ul>
      </section>
    </div>
  );
}

function Segmented({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="lab-seg" role="radiogroup" aria-label={label}>
      <span className="lab-seg-label">{label}</span>
      <div className="lab-seg-track">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} className="lab-seg-option" onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

type Loads = { playable?: number; riveStart?: number; riveLoaded?: number; firstFrame?: number; error?: string; riv?: number; wasm?: number; artMs?: number; artAt?: number };

/** One room, and what it took to get her going. Times are from the page's start. */
function Pane({ engine, phone }: { engine: Engine; phone: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [loads, setLoads] = useState<Loads>({});
  const hybrid = engine === 'hybrid';
  const unified = engine === 'unified';

  useEffect(() => {
    const el = box.current;
    if (!el || !unified) return;
    const onArt = (e: Event) => {
      const d = (e as CustomEvent<UnifiedEvent>).detail;
      if (d.phase === 'art-ready') setLoads((l) => ({ ...l, artMs: d.ms, artAt: d.at }));
      else setLoads((l) => ({ ...l, error: d.message ?? 'The pieces could not be painted.' }));
    };
    el.addEventListener('unified-kitten', onArt);
    return () => el.removeEventListener('unified-kitten', onArt);
  }, [unified]);

  useEffect(() => {
    const el = box.current;
    if (!el || !hybrid) return;
    const onRive = (e: Event) => {
      const d = (e as CustomEvent<RiveKittenEvent>).detail;
      setLoads((l) => ({
        ...l,
        ...(d.phase === 'loading' ? { riveStart: d.at } : {}),
        ...(d.phase === 'loaded' ? { riveLoaded: d.at } : {}),
        ...(d.phase === 'first-frame' ? { firstFrame: d.at } : {}),
        ...(d.phase === 'error' ? { error: d.message ?? 'The Rive file did not load.' } : {}),
      }));
    };
    el.addEventListener('rive-kitten', onRive);
    // What came over the wire for her: the Rive file and the runtime's wasm.
    const sizes = () => {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const size = (re: RegExp) => {
        const hit = entries.filter((x) => re.test(x.name)).pop();
        return hit ? hit.encodedBodySize || hit.transferSize || undefined : undefined;
      };
      setLoads((l) => ({ ...l, riv: size(/\.riv(\?|$)/), wasm: size(/rive(_fallback)?\.wasm(\?|$)/) }));
    };
    const po = new PerformanceObserver(sizes);
    po.observe({ type: 'resource', buffered: true });
    return () => {
      el.removeEventListener('rive-kitten', onRive);
      po.disconnect();
    };
  }, [hybrid]);

  const ms = (v?: number) => (v === undefined ? '…' : `${Math.round(v)} ms`);
  const kb = (v?: number) => (v === undefined ? '…' : `${(v / 1024).toFixed(0)} KB`);

  return (
    <section className="lab-pane" aria-label={TITLES[engine]}>
      <div className="lab-pane-head">
        <h2 className="lab-h2">{TITLES[engine]}</h2>
        <p className="lab-pane-sub">{SUBS[engine]}</p>
      </div>
      <div ref={box} className={`lab-stage${phone ? ' lab-phone' : ''}`}>
        <Room
          engine={engine}
          narrow={phone}
          copy={null}
          conversation={<p className="lab-note-stub">On the landing page, the note opens a conversation with Mocha.</p>}
          onStart={() => setLoads((l) => ({ ...l, playable: performance.now() }))}
        />
      </div>
      {hybrid && loads.error ? (
        <div className="lab-callout" role="status">
          <p className="lab-callout-title">No Rive file yet, so she&rsquo;s the painted still.</p>
          <p>
            The room plays around her. To see her move, build the file. In <code>frontend/</code>: sign in once with{' '}
            <code>~/.rive/bin/rive login</code>, run <code>~/.rive/bin/rive rive/kitten-bare --publish</code>, then <code>npm run lab</code>.
          </p>
        </div>
      ) : null}
      <dl className="lab-stats">
        <div>
          <dt>Room playable</dt>
          <dd>{ms(loads.playable)}</dd>
        </div>
        {hybrid ? (
          <>
            <div>
              <dt>Rive runtime + file</dt>
              <dd>{loads.error ? 'not loaded' : loads.riveLoaded && loads.riveStart ? ms(loads.riveLoaded - loads.riveStart) : '…'}</dd>
            </div>
            <div>
              <dt>Her first Rive frame</dt>
              <dd>{loads.error ? 'n/a' : ms(loads.firstFrame)}</dd>
            </div>
            <div>
              <dt>Rive file / wasm</dt>
              <dd>{loads.error ? 'n/a' : `${kb(loads.riv)} / ${kb(loads.wasm)}`}</dd>
            </div>
          </>
        ) : unified ? (
          <>
            <div>
              <dt>Pieces painted</dt>
              <dd>{loads.error ? 'failed' : ms(loads.artMs)}</dd>
            </div>
            <div>
              <dt>Her first frame</dt>
              <dd>{ms(loads.artAt)}</dd>
            </div>
            <div>
              <dt>Extra download</dt>
              <dd>none (cut from the page&rsquo;s SVG)</dd>
            </div>
          </>
        ) : (
          <div>
            <dt>Her art</dt>
            <dd>inline SVG, in the page</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

const TITLES: Record<Engine, string> = { gsap: 'GSAP', hybrid: 'Rive + GSAP', unified: 'One world' };
const SUBS: Record<Engine, string> = {
  gsap: 'An SVG puppet, animated by GSAP. What the landing page runs today.',
  hybrid: 'Her body in Rive, the room in GSAP.',
  unified: 'One canvas in the room’s coordinates: she walks, stalks, lands on toys and climbs into the box.',
};

/** The page's frame times over the last few seconds, and main-thread tasks over 50 ms. */
function FrameMeter({ shared }: { shared: boolean }) {
  const [stats, setStats] = useState<{ p50: number; p95: number; slow: number; long: number } | null>(null);
  useEffect(() => {
    const times: number[] = [];
    let last = performance.now();
    let raf = 0;
    let long = 0;
    const loop = (t: number) => {
      times.push(t - last);
      if (times.length > 240) times.shift();
      last = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    let po: PerformanceObserver | null = null;
    try {
      po = new PerformanceObserver((list) => {
        long += list.getEntries().length;
      });
      po.observe({ type: 'longtask', buffered: false });
    } catch {
      po = null;
    }
    const every = setInterval(() => {
      if (times.length < 30) return;
      const s = [...times].sort((a, b) => a - b);
      setStats({
        p50: s[Math.floor(s.length * 0.5)],
        p95: s[Math.floor(s.length * 0.95)],
        slow: (times.filter((x) => x > 20).length / times.length) * 100,
        long,
      });
    }, 500);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(every);
      po?.disconnect();
    };
  }, []);
  return (
    <p className="lab-meter" aria-live="off">
      <span className="lab-meter-label">Frame time{shared ? ', both rooms together' : ''}</span>
      {stats ? (
        <>
          <span>median {stats.p50.toFixed(1)} ms</span>
          <span>95th percentile {stats.p95.toFixed(1)} ms</span>
          <span>slow frames {stats.slow.toFixed(1)}%</span>
          <span>long tasks {stats.long}</span>
        </>
      ) : (
        <span>measuring…</span>
      )}
    </p>
  );
}

const CSS = `
html, body { background: ${PAPER}; }
.lab { min-height: 100vh; background: ${PAPER}; color: #382219; font-family: DMSans_400Regular, system-ui, sans-serif; padding: clamp(20px, 3vw, 40px); box-sizing: border-box; display: flex; flex-direction: column; gap: 20px; }
.lab *, .lab *::before, .lab *::after { box-sizing: border-box; }
.lab-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 20px 40px; }
.lab-eyebrow { margin: 0 0 6px; font-family: DMSans_500Medium, system-ui, sans-serif; font-size: 13px; letter-spacing: 0.02em; color: #95561F; }
.lab-title { margin: 0; font-family: Fraunces_400Regular, Georgia, serif; font-weight: 400; font-size: clamp(26px, 2.6vw, 36px); line-height: 1.1; max-width: 22em; }
.lab-lead { margin: 10px 0 0; max-width: 62ch; font-size: 15px; line-height: 1.5; color: #5E463A; }
.lab-controls { display: flex; flex-wrap: wrap; gap: 12px 20px; }
.lab-seg { display: flex; flex-direction: column; gap: 6px; }
.lab-seg-label { font-size: 12px; color: #6E5649; }
.lab-seg-track { display: inline-flex; padding: 3px; border-radius: 999px; background: #F3E6D2; }
.lab-seg-option { appearance: none; border: 0; background: transparent; color: #5E463A; font: 14px DMSans_500Medium, system-ui, sans-serif; padding: 8px 14px; border-radius: 999px; cursor: pointer; transition: background 160ms ease, color 160ms ease; }
.lab-seg-option:hover { color: #382219; }
.lab-seg-option[aria-checked="true"] { background: #FFFFFF; color: #382219; box-shadow: 0 1px 2px rgba(56, 34, 25, 0.12); }
.lab-seg-option:focus-visible { outline: 2px solid #382219; outline-offset: 2px; }
.lab-meter { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 13px; color: #5E463A; font-variant-numeric: tabular-nums; }
.lab-meter-label { font-family: DMSans_500Medium, system-ui, sans-serif; color: #382219; }
.lab-panes { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
.lab-panes.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.lab-pane { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.lab-pane-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; }
.lab-h2 { margin: 0; font-family: Fraunces_400Regular, Georgia, serif; font-weight: 400; font-size: 22px; }
.lab-pane-sub { margin: 0; font-size: 14px; color: #6E5649; }
.lab-stage { position: relative; aspect-ratio: 16 / 10; border-radius: 18px; overflow: hidden; background: #F5E6CF; box-shadow: inset 0 0 0 1px rgba(56, 34, 25, 0.1); }
.lab-panes:not(.is-two) .lab-stage:not(.lab-phone) { aspect-ratio: auto; height: min(74vh, 62.5vw); }
.lab-stage .lp-room { margin: 0; height: 100%; min-height: 0; }
.lab-stage .lp-room-copy { display: none; }
.lab-stage.lab-phone { aspect-ratio: auto; width: min(100%, 390px); margin: 0 auto; }
.lab-stage.lab-phone .lp-room { height: auto; overflow: visible; }
.lab-stage.lab-phone .room-view { position: relative; inset: auto; aspect-ratio: 1; }
.lab-note-stub { margin: 0; font-size: 15px; line-height: 1.45; color: #5E463A; }
.lab-callout { padding: 14px 16px; border-radius: 14px; background: #FFF0D5; font-size: 14px; line-height: 1.5; color: #5E463A; }
.lab-callout p { margin: 0; }
.lab-callout-title { font-family: DMSans_500Medium, system-ui, sans-serif; color: #382219; margin-bottom: 4px !important; }
.lab-callout code, .lab-try code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; background: rgba(56, 34, 25, 0.06); padding: 1px 5px; border-radius: 5px; }
.lab-stats { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px 16px; }
.lab-stats div { display: flex; flex-direction: column; gap: 2px; }
.lab-stats dt { font-size: 12px; color: #6E5649; }
.lab-stats dd { margin: 0; font-family: DMSans_500Medium, system-ui, sans-serif; font-size: 15px; font-variant-numeric: tabular-nums; }
.lab-try { border-top: 1px solid rgba(56, 34, 25, 0.12); padding-top: 18px; }
.lab-try ul { margin: 10px 0 0; padding-left: 20px; display: grid; gap: 6px; font-size: 15px; line-height: 1.45; color: #5E463A; max-width: 70ch; }
@media (max-width: 899px) {
  .lab-panes.is-two { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .lab-seg-option { transition: none; }
}
${ROOM_CSS}
`;
