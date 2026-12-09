import { useEffect, useRef, useState } from 'react';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { AuthForm, useServerHealth, type AuthMode, type AuthTone } from '@/components/AuthForm';
import { KittenScene, LANDING_ART_CSS } from '@/components/LandingArt.web';
import { MochaFigure } from '@/components/MochaCat';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth';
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
 * conversation. Logging in and creating an account happen in dialogs over the page.
 */
export function Landing() {
  // Until the faces arrive the page shows in fallbacks (Georgia, the system sans), never blank.
  useFonts({ Fraunces_400Regular, Fraunces_500Medium, DMSans_400Regular, DMSans_500Medium });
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

  return (
    <div className="lp">
      <style>{CSS}</style>
      <div className="lp-wrap">
        <header className="lp-nav">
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

const CSS = `
.lp { min-height: 100%; height: 100%; overflow-y: auto; overflow-x: hidden; background: ${P.paper}; color: ${P.ink}; font-family: ${FONTS.sans}; -webkit-font-smoothing: antialiased; }
.lp *, .lp *::before, .lp *::after { box-sizing: border-box; }
.lp :where(p, h1, h2) { margin: 0; }
.lp :where(button) { font: inherit; color: inherit; cursor: pointer; }
.lp :focus-visible { outline: 2px solid ${P.ink}; outline-offset: 3px; }
.lp ::selection { background: ${P.butter}; color: ${P.ink}; }
.lp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.lp-wrap { max-width: 1280px; min-height: 100%; margin: 0 auto; padding: 0 clamp(20px, 4vw, 56px) clamp(32px, 4vw, 48px); display: flex; flex-direction: column; }
.lp-wrap > main { flex: 1; display: flex; flex-direction: column; justify-content: center; padding-bottom: clamp(0px, 3vh, 32px); }

/* Navigation: transparent, on the hero's edges. */
.lp-nav { display: flex; align-items: center; justify-content: space-between; height: 84px; }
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
}
/* Phone: a compact bar, the headline allowed to wrap. */
@media (max-width: 520px) {
  .lp-nav { height: 68px; }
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
}
@media (prefers-reduced-motion: reduce) {
  .lp-in, .lp-in-art { animation: none; }
  .lp-followup, .lp-confirm { animation: lp-fade 200ms ease both; }
  .lp-u-mark path, .lp-check svg { animation: none; }
  .lp-arrow, .lp-action svg { transition: none; }
  @keyframes lp-fade { from { opacity: 0; } to { opacity: 1; } }
}
${LANDING_ART_CSS}
`;
