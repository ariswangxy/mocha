import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { AuthForm, useServerHealth, type AuthMode, type AuthTone } from '@/components/AuthForm';
import { CatFigure, type CatMood } from '@/components/CatCharacter';
import { KittenScene, LANDING_ART_CSS } from '@/components/LandingArt.web';
import { MochaFigure } from '@/components/MochaCat';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { rememberCoat, useAuth } from '@/lib/auth';
import { appearanceFromTraits } from '@/lib/catAppearance';
import { NAMED_COATS } from '@/lib/catTraits';
import { useReduceMotion } from '@/lib/reduceMotion';
import { FontGate } from '@/lib/fonts';
import type { CatAppearance } from '@/lib/catAppearance';
import { colors } from '@/theme';

/** The public page's own palette: a picture book's paper, cocoa ink, terracotta, butter and olive. */
const P = {
  paper: '#FFF9F0',
  ink: '#382219',
  ink2: '#5E463A',
  ink3: '#6E5649',
  button: '#553628',
  buttonHover: '#45291D',
  terracotta: '#D97745',
  butter: '#FFF0D5',
  olive: '#838754',
  ochre: '#D29B34',
  danger: colors.danger,
};

const FONTS = {
  display: 'Fraunces_400Regular, Georgia, serif',
  displayMedium: 'Fraunces_500Medium, Georgia, serif',
  sans: 'DMSans_400Regular, system-ui, sans-serif',
  sansMedium: 'DMSans_500Medium, system-ui, sans-serif',
};

/** The account dialogs set the shared form in this page's palette and faces. */
const TONE: AuthTone = {
  ink: P.ink,
  ink2: P.ink2,
  muted: '#7A6255',
  danger: P.danger,
  field: '#FFFFFF',
  button: P.button,
  onButton: P.paper,
  sans: FONTS.sans,
  sansMedium: FONTS.sansMedium,
  paperRing: P.paper,
};

/**
 * Mocha's public landing page (web): a transparent bar with Log in and Create account, a hero
 * that pairs the headline and the demo with an illustrated kitten, and one working preview of a
 * conversation, all in the first screen; below it, the cat in any coat ("Does this look like your
 * cat?"). Logging in and creating an account happen in dialogs over the page.
 */
export function Landing() {
  // The page first appears in its own faces, so no line rewraps and nothing below it (the
  // preview, the coat picker's cat) moves when they land. It waits for these four only, never
  // the app's; if they fail or are slow (2.5s), it shows in Georgia and the system sans instead.
  return (
    <FontGate fonts={LANDING_FONTS} ground={P.paper}>
      <LandingPage />
    </FontGate>
  );
}

const LANDING_FONTS = { Fraunces_400Regular, Fraunces_500Medium, DMSans_400Regular, DMSans_500Medium };

function LandingPage() {
  const { startDemo } = useAuth();
  const { signup, demo, serverDown } = useServerHealth();
  const [dialog, setDialogState] = useState<AuthMode | null>(null);
  // The dialogs open from plain buttons, so focus goes back to the one that opened them by hand.
  const opener = useRef<HTMLElement | null>(null);
  const setDialog = (next: AuthMode | null) => {
    if (next && !dialog) opener.current = document.activeElement as HTMLElement | null;
    setDialogState(next);
  };
  useEffect(() => {
    if (dialog || !opener.current) return;
    const el = opener.current;
    opener.current = null;
    const frame = requestAnimationFrame(() => el.focus());
    return () => cancelAnimationFrame(frame);
  }, [dialog]);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  const tryDemo = async () => {
    if (demoBusy) return;
    setDemoBusy(true);
    setDemoError(null);
    try {
      await startDemo();
    } catch (e) {
      setDemoError((e as Error).message);
      setDemoBusy(false);
    }
  };

  // Until the server says otherwise the demo is offered; if it's switched off, the main action opens an account instead.
  const demoOff = demo === false;
  const canSignUp = signup !== 'closed';

  // The bar stays pinned; once the page has moved off the top it gets a hairline so it reads as
  // separate from what scrolls under it. A class on the element, so scrolling never re-renders.
  const page = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const sync = () => bar.current?.classList.toggle('is-stuck', el.scrollTop > 0);
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    return () => el.removeEventListener('scroll', sync);
  }, []);

  return (
    <div ref={page} className="lp">
      <style>{CSS}</style>
      <div className="lp-wrap">
        <header ref={bar} className="lp-nav">
          <a className="lp-brand" href="/" aria-label="Mocha">
            <span className="lp-brand-cat" aria-hidden="true"><MochaFigure height={30} crop="head" still /></span>
            <span className="lp-wordmark">Mocha</span>
          </a>
          <nav className="lp-account" aria-label="Account">
            <button type="button" className="lp-login" onClick={() => setDialog('login')}>Log in</button>
            {canSignUp ? (
              <button type="button" className="lp-signup" onClick={() => setDialog('signup')}>Create account</button>
            ) : null}
          </nav>
        </header>

        <main>
          <div className="lp-fold">
          <section className="lp-hero" aria-labelledby="lp-title">
            <div className="lp-copy">
              <h1 id="lp-title" className="lp-h1">
                <span className="lp-line lp-in" style={{ animationDelay: '60ms' }}>Your first foster,</span>
                <span className="lp-line lp-in" style={{ animationDelay: '160ms' }}>
                  <span className="lp-u">
                    one day
                    <svg className="lp-u-mark" viewBox="0 0 220 24" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M4 15C40 9 88 8 132 10C162 11 190 13 216 9" />
                      <path d="M14 19C60 14 118 14 176 16" className="lp-u-second" />
                    </svg>
                  </span>{' '}
                  at a time.
                </span>
              </h1>
              <p className="lp-lead lp-in" style={{ animationDelay: '280ms' }}>
                Ask questions, keep track of care, and turn advice into daily reminders for your foster cat.
              </p>
              <div className="lp-cta-row lp-in" style={{ animationDelay: '360ms' }}>
                {demoOff ? (
                  <button type="button" className="lp-cta" onClick={() => setDialog(canSignUp ? 'signup' : 'login')}>
                    {canSignUp ? 'Create your account' : 'Log in'} <span className="lp-arrow" aria-hidden="true">→</span>
                  </button>
                ) : (
                  <>
                    <button type="button" className="lp-cta" onClick={tryDemo} disabled={demoBusy} aria-busy={demoBusy}>
                      {demoBusy ? 'Setting up Mocha…' : <>Try the demo <span className="lp-arrow" aria-hidden="true">→</span></>}
                    </button>
                    <p className="lp-micro">Meet Mocha. No sign-up needed.</p>
                  </>
                )}
              </div>
              {serverDown || demoError ? (
                <p className="lp-error" role="alert">
                  {demoError ?? "Mocha's server isn't reachable right now. Please try again in a little while."}
                </p>
              ) : null}
            </div>
            <LiveArt />
          </section>

          <Preview />
          </div>

          <CoatShowcase onCreate={canSignUp ? () => setDialog('signup') : null} />
        </main>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent style={{ backgroundColor: P.paper, maxWidth: 420, padding: 28, borderRadius: 24, borderColor: 'rgba(56, 34, 25, 0.12)' }}>
          {dialog ? <AccountForm mode={dialog} onModeChange={setDialog} signup={signup} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Inside the dialog: its title and lead for the mode, then the shared account form. */
function AccountForm({ mode, onModeChange, signup }: { mode: AuthMode; onModeChange: (m: AuthMode) => void; signup: ReturnType<typeof useServerHealth>['signup'] }) {
  const creating = mode === 'signup';
  const lead = creating
    ? signup === 'invite'
      ? 'You need all three: a username, a password, and the invite code you were given.'
      : 'Choose a username and a password.'
    : 'Your first foster. You’re not alone.';
  return (
    <>
      <DialogHeader>
        <DialogTitle style={{ fontFamily: FONTS.displayMedium, fontSize: 30, lineHeight: 36, color: P.ink, fontWeight: 'normal' }}>
          {creating ? 'Create your account' : 'Log in'}
        </DialogTitle>
        <DialogDescription style={{ fontFamily: FONTS.sans, fontSize: 16, lineHeight: 24, color: P.ink2 }}>{lead}</DialogDescription>
      </DialogHeader>
      <AuthForm key={mode} mode={mode} onModeChange={onModeChange} signup={signup} tone={TONE} />
    </>
  );
}

/** The illustration, moving only while it's on screen and the tab is visible. */
function LiveArt() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let seen = false;
    const sync = () => el.classList.toggle('is-live', seen && document.visibilityState === 'visible');
    const io = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return (
    <div ref={ref} className="lp-art lp-in-art">
      <KittenScene className="lp-scene" />
    </div>
  );
}

/**
 * One exchange, working: the reminder button sets the reminder here on the page (nothing is
 * saved) and Mocha confirms; Undo puts it back. Focus follows the control that replaces the one
 * pressed, so a keyboard user never loses their place.
 */
function Preview() {
  const [set, setSet] = useState(false);
  const action = useRef<HTMLButtonElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    (set ? undo : action).current?.focus();
  }, [set]);
  const toggle = (next: boolean) => {
    moved.current = true;
    setSet(next);
  };
  return (
    <section className="lp-preview-wrap lp-in" style={{ animationDelay: '460ms' }} aria-labelledby="lp-preview-title">
      <h2 id="lp-preview-title" className="lp-sr">A conversation with Mocha</h2>
      <div className="lp-preview">
        <div className="lp-you">
          <span className="lp-sr">You: </span>
          <p>Mocha finally came out from under the bed!</p>
        </div>
        <div className="lp-mocha">
          <span className="lp-avatar" aria-hidden="true">
            <MochaFigure height={40} crop="head" mood={set ? 'happy' : 'listen'} />
          </span>
          <div className="lp-reply">
            <span className="lp-sr">Mocha: </span>
            <p>That’s a big step. Want a reminder to sit with her again tonight?</p>
            {set ? <p className="lp-followup">Done. I’ll nudge you at 7 tonight.</p> : null}
          </div>
          <div className="lp-action-slot">
            {set ? (
              <div className="lp-confirm" role="status">
                <span className="lp-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
                </span>
                <span className="lp-confirm-text">Reminder set for 7:00 PM</span>
                <button ref={undo} type="button" className="lp-undo" onClick={() => toggle(false)}>Undo</button>
              </div>
            ) : (
              <button ref={action} type="button" className="lp-action" onClick={() => toggle(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M10.268 21a2 2 0 0 0 3.464 0" />
                  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
                </svg>
                Remind me at 7 PM
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Every coat the picker offers, painted once when the page loads: a pick only hands the cat an
 * appearance that already exists (no work, no fetch), and the swatches draw from the same paint.
 */
const LOOKS = Object.fromEntries(NAMED_COATS.map((c) => [c.id, appearanceFromTraits(c.traits)])) as Record<CoatId, CatAppearance>;

/** The swatch for a named coat: its fur and the pattern's mark, in a 22px disc. */
function Swatch({ id }: { id: CoatId }) {
  const coat = NAMED_COATS.find((c) => c.id === id)!;
  const a = LOOKS[id];
  const m = a.coat.markings;
  return (
    <svg className="lp-swatch" viewBox="0 0 22 22" aria-hidden="true">
      <defs>
        <clipPath id={`lp-sw-${id}`}><circle cx="11" cy="11" r="11" /></clipPath>
      </defs>
      <g clipPath={`url(#lp-sw-${id})`}>
        <rect width="22" height="22" fill={a.coat.fur} />
        {m.kind === 'stripes' ? <path d="M3 4 L9 16 M9 1 L15 13 M15 -2 L21 10 M-2 10 L3 20" stroke={m.color} strokeWidth="2.2" strokeLinecap="round" /> : null}
        {m.kind === 'patches' ? <><path d="M-1 -1 H11 C11 6 7 10 -1 10 Z" fill={m.colors[0]} /><path d="M23 9 C15 9 12 15 14 23 H23 Z" fill={m.colors[1]} /></> : null}
        {m.kind === 'mask' ? <ellipse cx="11" cy="18" rx="9" ry="7" fill={m.color} /> : null}
        {coat.traits.pattern === 'tuxedo' ? <path d="M5 23 C6 15 8.5 12 11 12 C13.5 12 16 15 17 23 Z" fill={a.coat.chest ?? a.coat.muzzle} /> : null}
      </g>
      {/* A hairline rim, drawn over the fur so a pale coat still reads against the paper. */}
      <circle cx="11" cy="11" r="10.5" fill="none" stroke="rgba(56, 34, 25, 0.28)" strokeWidth="1" />
    </svg>
  );
}

type CoatId = (typeof NAMED_COATS)[number]['id'];

/**
 * "Does this look like your cat?": the app's own cat character, big, in whichever coat you pick.
 * She repaints in place (her breathing, blinking and tail carry on), smiles and hops when you
 * choose, glances at a swatch you point at, and dozes off if left alone. The swatches are the
 * coats the app draws. A pick is remembered, so an account made from here starts its cat with it.
 */
function CoatShowcase({ onCreate }: { onCreate: (() => void) | null }) {
  const [picked, setPicked] = useState<CoatId>('brown-tabby');
  const appearance = LOOKS[picked];
  const [pleased, setPleased] = useState(0); // counts picks, so each one restarts her happy moment
  const [happy, setHappy] = useState(false);
  const [look, setLook] = useState<number | null>(null);
  const { width } = useWindowDimensions();
  const height = width <= 520 ? 168 : width <= 899 ? 196 : 232;

  // She lives only while she's on screen, and the doze timer starts once she's been seen.
  const stage = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => {
      setOnScreen(entry.isIntersecting);
      if (entry.isIntersecting) setSeen(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!happy) return;
    const t = setTimeout(() => setHappy(false), 900);
    return () => clearTimeout(t);
  }, [happy, pleased]);

  const choose = (id: CoatId) => {
    setPicked(id);
    setPleased((n) => n + 1);
    setHappy(true);
    rememberCoat(NAMED_COATS.find((c) => c.id === id)!.text);
  };
  // She glances toward the swatch you point at (it sits below her, so she looks down at it);
  // with reduced motion, hovering moves nothing.
  const calm = useReduceMotion();
  const glance = (el: HTMLElement) => {
    const s = stage.current?.getBoundingClientRect();
    if (!s || calm) return;
    const r = el.getBoundingClientRect();
    setLook(Math.max(-1, Math.min(1, (r.left + r.width / 2 - (s.left + s.width / 2)) / 220)));
  };
  // Arrow keys move the choice, as in any radio group; Home and End jump to the ends.
  const group = useRef<HTMLDivElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    const i = NAMED_COATS.findIndex((c) => c.id === picked);
    const n = NAMED_COATS.length;
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const j = (next + n) % n;
    choose(NAMED_COATS[j].id);
    group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[j]?.focus();
  };

  const mood: CatMood = happy ? 'happy' : look != null ? 'listen' : 'idle';
  const name = NAMED_COATS.find((c) => c.id === picked)!.text;
  return (
    <section className="lp-coats" aria-labelledby="lp-coats-title">
      <div className="lp-coats-head">
        <h2 id="lp-coats-title" className="lp-h2">Does this look like your cat?</h2>
        <p className="lp-coats-lead">Explore different coat colors and patterns to see how your cat would look in Mocha.</p>
      </div>
      <div className="lp-coats-stage">
        <div ref={stage} className="lp-coats-cat" role="img" aria-label={`Mocha's cat character as a ${name.toLowerCase()} cat`}>
          <svg className="lp-coats-wash" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
            <filter id="lp-coats-wash" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="4" result="warp" />
              <feDisplacementMap in="SourceGraphic" in2="warp" scale="22" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <path filter="url(#lp-coats-wash)" fill={P.butter} d="M58 150C60 82 130 34 214 38C302 42 352 92 346 156C340 214 282 236 200 234C114 232 56 212 58 150Z" />
          </svg>
          <div className="lp-coats-figure">
            <CatFigure appearance={appearance} height={height} mood={mood} look={look ?? 0} still={!onScreen} doze={seen ? 16000 : undefined} />
          </div>
        </div>
        <div ref={group} className="lp-swatches" role="radiogroup" aria-label="Coat" onKeyDown={onKey} onMouseLeave={() => setLook(null)}>
          {NAMED_COATS.map((c) => {
            const on = c.id === picked;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                className="lp-coat"
                onClick={() => choose(c.id)}
                onMouseEnter={(e) => glance(e.currentTarget)}
                onFocus={(e) => glance(e.currentTarget)}
                onBlur={() => setLook(null)}
              >
                <Swatch id={c.id} />
                <span>{c.text}</span>
              </button>
            );
          })}
        </div>
      </div>
      {onCreate ? (
        <div className="lp-coats-cta-row">
          <button type="button" className="lp-coats-cta" onClick={onCreate}>
            Create your cat’s profile <span className="lp-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}

const CSS = `
.lp { min-height: 100%; height: 100%; overflow-y: auto; overflow-x: hidden; scroll-padding-top: calc(84px + env(safe-area-inset-top, 0px)); background: ${P.paper}; color: ${P.ink}; font-family: ${FONTS.sans}; -webkit-font-smoothing: antialiased; }
.lp *, .lp *::before, .lp *::after { box-sizing: border-box; }
.lp :where(p, h1, h2) { margin: 0; }
.lp :where(button) { font: inherit; color: inherit; cursor: pointer; }
.lp :focus-visible { outline: 2px solid ${P.ink}; outline-offset: 3px; }
.lp ::selection { background: ${P.butter}; color: ${P.ink}; }
.lp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.lp-wrap { max-width: 1280px; min-height: 100%; margin: 0 auto; padding: 0 clamp(20px, 4vw, 56px) clamp(32px, 4vw, 48px); display: flex; flex-direction: column; }
.lp-wrap > main { flex: 1; display: flex; flex-direction: column; }
/* The first screen: nav, hero and preview, centred in the window as before; the coats follow below. */
.lp-fold { min-height: calc(100vh - 84px - clamp(32px, 4vw, 48px)); display: flex; flex-direction: column; justify-content: center; padding-bottom: clamp(0px, 3vh, 32px); }

/* Navigation: pinned to the top, on the page's own paper (drawn edge to edge, past the column's
   padding), with a hairline only once the page has scrolled. Sticky keeps its place in the flow,
   so nothing moves and nothing sits under it at the top. */
.lp-nav { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; height: calc(84px + env(safe-area-inset-top, 0px)); padding-top: env(safe-area-inset-top, 0px); }
.lp-nav::before { content: ""; position: absolute; z-index: -1; top: 0; bottom: 0; left: calc(50% - 50vw); right: calc(50% - 50vw); background: ${P.paper}; box-shadow: 0 1px 0 rgba(56, 34, 25, 0); transition: box-shadow 160ms ease; }
.lp-nav.is-stuck::before { box-shadow: 0 1px 0 rgba(56, 34, 25, 0.1), 0 8px 18px -14px rgba(56, 34, 25, 0.35); }
.lp-brand { display: inline-flex; align-items: center; gap: 10px; color: ${P.ink}; text-decoration: none; border-radius: 8px; }
.lp-brand-cat { display: inline-flex; }
.lp-wordmark { font-family: ${FONTS.displayMedium}; font-size: 26px; line-height: 1; letter-spacing: -0.01em; }
.lp-account { display: flex; align-items: center; gap: 8px; }
.lp-login { background: none; border: 0; height: 44px; padding: 0 14px; border-radius: 999px; font-family: ${FONTS.sansMedium}; font-size: 16px; text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 5px; text-decoration-thickness: 1.5px; transition: text-decoration-color 160ms ease; }
.lp-login:hover { text-decoration-color: ${P.terracotta}; }
.lp-signup { background: transparent; border: 1.5px solid ${P.button}; height: 44px; padding: 0 20px; border-radius: 999px; font-family: ${FONTS.sansMedium}; font-size: 16px; transition: background-color 160ms ease; }
.lp-signup:hover { background: ${P.butter}; }
.lp-signup:active, .lp-login:active { transform: scale(0.98); }

/* Hero: 48 / 52, the copy on the left, the illustration bleeding into the paper on the right. */
.lp-hero { display: grid; grid-template-columns: 48fr 52fr; align-items: center; column-gap: clamp(16px, 2vw, 32px); padding-top: clamp(8px, 2vh, 24px); }
.lp-h1 { font-family: ${FONTS.display}; font-weight: normal; font-size: clamp(48px, 5.5vw, 84px); line-height: 1.02; letter-spacing: -0.025em; color: ${P.ink}; }
.lp-line { display: block; white-space: nowrap; }
.lp-u { position: relative; display: inline-block; white-space: nowrap; }
.lp-u-mark { position: absolute; left: -2%; bottom: -0.12em; width: 104%; height: 0.26em; overflow: visible; pointer-events: none; }
.lp-u-mark path { fill: none; stroke: ${P.ochre}; stroke-width: 5; stroke-linecap: round; stroke-dasharray: 240; stroke-dashoffset: 0; animation: lp-draw 760ms cubic-bezier(0.65, 0, 0.35, 1) 620ms both; }
.lp-u-mark .lp-u-second { stroke-width: 3; opacity: 0.55; animation-delay: 860ms; }
.lp-lead { margin-top: clamp(20px, 2.4vw, 28px); max-width: 30em; font-size: clamp(18px, 1.35vw, 20px); line-height: 1.6; color: ${P.ink2}; }
.lp-cta-row { margin-top: clamp(24px, 2.8vw, 36px); display: flex; flex-wrap: wrap; align-items: center; column-gap: 20px; row-gap: 12px; }
.lp-cta { display: inline-flex; align-items: center; gap: 10px; height: 58px; padding: 0 30px; border: 0; border-radius: 999px; background: ${P.button}; color: ${P.paper}; font-family: ${FONTS.sansMedium}; font-size: 18px; transition: background-color 160ms ease, transform 120ms ease; }
.lp-cta:hover { background: ${P.buttonHover}; }
.lp-cta:active { transform: scale(0.98); }
.lp-cta:disabled { cursor: progress; opacity: 0.85; }
.lp-arrow { display: inline-block; transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.lp-cta:hover .lp-arrow { transform: translateX(4px); }
.lp-micro { font-size: 16px; line-height: 1.5; color: ${P.ink3}; }
.lp-error { margin-top: 14px; font-size: 16px; line-height: 1.5; color: ${P.danger}; max-width: 30em; }
/* On wide screens the scene runs a little past the column into the page margin; never far enough to clip. */
.lp-art { position: relative; margin-right: calc(-1 * clamp(0px, (100vw - 1180px) / 2, 90px)); }
.lp-scene { display: block; width: 100%; height: auto; max-height: min(50vh, 460px); }

/* The preview: one wide butter panel, the exchange set like a page from a conversation. */
.lp-preview-wrap { margin-top: clamp(16px, 3.5vh, 40px); }
.lp-preview { background: ${P.butter}; border-radius: 28px; padding: clamp(20px, 2.4vw, 28px) clamp(20px, 3vw, 40px); display: flex; flex-direction: column; gap: 14px; }
.lp-you { align-self: flex-end; max-width: 80%; background: ${P.paper}; border-radius: 20px 20px 6px 20px; padding: 10px 18px; font-size: 18px; line-height: 1.5; }
.lp-mocha { display: grid; grid-template-columns: auto 1fr; align-items: start; column-gap: 14px; row-gap: 14px; }
.lp-avatar { display: inline-flex; margin-top: -6px; }
.lp-reply { font-size: 18px; line-height: 1.55; padding-top: 2px; max-width: 34em; }
.lp-followup { margin-top: 4px; color: ${P.ink2}; animation: lp-rise 320ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.lp-action-slot { grid-column: 2; display: flex; justify-content: flex-start; min-height: 48px; }
.lp-action { display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 22px 0 18px; border-radius: 999px; border: 1.5px solid ${P.button}; background: ${P.paper}; font-family: ${FONTS.sansMedium}; font-size: 16px; white-space: nowrap; transition: background-color 160ms ease, transform 120ms ease; }
.lp-action:hover { background: #FFFDF8; }
.lp-action:hover svg { transform: rotate(-12deg); }
.lp-action:active { transform: scale(0.98); }
.lp-action svg { width: 18px; height: 18px; fill: none; stroke: ${P.terracotta}; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1); transform-origin: 50% 10%; }
.lp-confirm { display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 6px 0 8px; border-radius: 999px; background: ${P.paper}; font-family: ${FONTS.sansMedium}; font-size: 16px; white-space: nowrap; animation: lp-pop 300ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.lp-check { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; background: ${P.olive}; }
.lp-check svg { width: 18px; height: 18px; fill: none; stroke: ${P.paper}; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 24; animation: lp-draw-check 360ms cubic-bezier(0.65, 0, 0.35, 1) 120ms both; }
.lp-undo { background: none; border: 0; height: 40px; padding: 0 14px; border-radius: 999px; font-family: ${FONTS.sansMedium}; font-size: 15px; color: ${P.ink2}; text-decoration: underline; text-underline-offset: 4px; }
.lp-undo:hover { color: ${P.ink}; }

/* "Does this look like your cat?": copy and its action on the left, the cat and her coats on the right. */
.lp-coats { display: grid; grid-template-columns: 44fr 56fr; grid-template-areas: ". stage" "head stage" "cta stage" ". stage"; grid-template-rows: 1fr auto auto 1.15fr; align-items: start; column-gap: clamp(24px, 4vw, 64px); margin-top: clamp(72px, 12vh, 136px); padding-bottom: clamp(16px, 4vh, 48px); }
.lp-coats-head { grid-area: head; }
.lp-h2 { font-family: ${FONTS.display}; font-weight: normal; font-size: clamp(38px, 3.9vw, 58px); line-height: 1.06; letter-spacing: -0.02em; color: ${P.ink}; max-width: 9.5em; text-wrap: balance; }
.lp-coats-lead { margin-top: clamp(16px, 1.8vw, 22px); max-width: 24em; font-size: clamp(18px, 1.35vw, 20px); line-height: 1.6; color: ${P.ink2}; }
.lp-coats-cta-row { grid-area: cta; margin-top: clamp(24px, 2.8vw, 36px); }
.lp-coats-cta { display: inline-flex; align-items: center; gap: 10px; height: 58px; padding: 0 28px; border: 1.5px solid ${P.button}; border-radius: 999px; background: transparent; color: ${P.ink}; font-family: ${FONTS.sansMedium}; font-size: 18px; transition: background-color 160ms ease, transform 120ms ease; }
.lp-coats-cta:hover { background: ${P.butter}; }
.lp-coats-cta:hover .lp-arrow { transform: translateX(4px); }
.lp-coats-cta:active { transform: scale(0.98); }
.lp-coats-stage { grid-area: stage; display: flex; flex-direction: column; align-items: center; }
.lp-coats-cat { position: relative; display: flex; justify-content: center; width: min(100%, 420px); padding: 18px 0 6px; }
.lp-coats-wash { position: absolute; inset: 0 -4% -2%; width: 108%; height: 102%; overflow: visible; }
.lp-coats-figure { position: relative; }
/* A little burst beside her head when she gets a new coat: three pencil strokes, drawn out and gone. */
.lp-swatches { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 640px; margin-top: 20px; }
.lp-coat { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px 0 10px; border: 0; border-radius: 999px; background: transparent; box-shadow: inset 0 0 0 1px rgba(56, 34, 25, 0.22); font-family: ${FONTS.sansMedium}; font-size: 15px; color: ${P.ink}; white-space: nowrap; transition: transform 120ms ease; }
.lp-coat:hover { box-shadow: inset 0 0 0 1px rgba(56, 34, 25, 0.5); transition: box-shadow 160ms ease, transform 120ms ease; }
/* Choosing changes both chips in the same frame as the cat's coat, so two never look chosen. */
.lp-coat[aria-checked="true"] { background: ${P.butter}; box-shadow: inset 0 0 0 1.5px ${P.button}; transition: transform 120ms ease; }
.lp-coat:active { transform: scale(0.98); }
.lp-swatch { width: 22px; height: 22px; flex: none; border-radius: 999px; }

/* One entrance: the headline lines rise in turn, the underline draws itself, the scene settles. */
.lp-in { animation: lp-rise 720ms cubic-bezier(0.16, 1, 0.3, 1) both; }
.lp-in-art { animation: lp-settle 900ms cubic-bezier(0.16, 1, 0.3, 1) 180ms both; }
@keyframes lp-rise { from { transform: translateY(12px); } to { transform: none; } }
@keyframes lp-settle { from { transform: translateY(8px) scale(0.985); } to { transform: none; } }
@keyframes lp-draw { from { stroke-dashoffset: 240; } to { stroke-dashoffset: 0; } }
@keyframes lp-draw-check { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }
@keyframes lp-pop { from { opacity: 0; transform: scale(0.94); } to { opacity: 1; transform: none; } }

/* Tablet: one column, the scene under the copy. */
@media (max-width: 899px) {
  .lp-hero { grid-template-columns: 1fr; row-gap: 8px; padding-top: 8px; }
  .lp-art { margin: 0 auto; width: min(100%, 560px); }
  .lp-scene { max-height: none; }
  .lp-preview-wrap { margin-top: 8px; }
  .lp-coats { grid-template-columns: 1fr; grid-template-areas: "head" "stage" "cta"; grid-template-rows: auto; justify-items: center; text-align: center; margin-top: clamp(56px, 10vh, 96px); }
  .lp-h2, .lp-coats-lead { margin-left: auto; margin-right: auto; }
  .lp-coats-stage { margin-top: 20px; width: 100%; }
  .lp-coats-cta-row { margin-top: 28px; }
}
/* Phone: a compact bar, the headline allowed to wrap. */
@media (max-width: 520px) {
  .lp-nav { height: calc(68px + env(safe-area-inset-top, 0px)); }
  .lp { scroll-padding-top: calc(68px + env(safe-area-inset-top, 0px)); }
  .lp-wordmark { font-size: 22px; }
  .lp-account { gap: 2px; }
  .lp-login { padding: 0 10px; font-size: 15px; }
  .lp-signup { height: 40px; padding: 0 14px; font-size: 15px; }
  .lp-line { white-space: normal; }
  .lp-h1 { font-size: clamp(40px, 11.5vw, 48px); line-height: 1.05; }
  .lp-cta { width: 100%; justify-content: center; }
  .lp-micro { width: 100%; text-align: center; }
  .lp-you { max-width: 92%; font-size: 17px; }
  .lp-reply { font-size: 17px; }
  .lp-preview { border-radius: 22px; }
  .lp-fold { min-height: calc(100vh - 68px - 32px); }
  .lp-h2 { font-size: clamp(34px, 9.5vw, 40px); }
  .lp-coats-lead { font-size: 17px; }
  .lp-swatches { display: grid; grid-template-columns: repeat(3, 1fr); width: 100%; gap: 8px; }
  .lp-coat { flex-direction: column; justify-content: center; gap: 6px; height: 68px; padding: 6px 4px; border-radius: 16px; font-size: 14px; white-space: normal; text-align: center; line-height: 1.2; }
  .lp-coats-cta-row { width: 100%; }
  .lp-coats-cta { width: 100%; justify-content: center; }
}
@media (prefers-reduced-motion: reduce) {
  .lp-in, .lp-in-art { animation: none; }
  .lp-followup, .lp-confirm { animation: lp-fade 200ms ease both; }
  .lp-u-mark path, .lp-check svg { animation: none; }
  .lp-arrow, .lp-action svg { transition: none; }
  .lp-coat, .lp-coat:hover, .lp-coat[aria-checked="true"], .lp-coats-cta, .lp-nav::before { transition: none; }
  .lp-coat:active, .lp-coats-cta:active { transform: none; }
  @keyframes lp-fade { from { opacity: 0; } to { opacity: 1; } }
}
${LANDING_ART_CSS}
`;
