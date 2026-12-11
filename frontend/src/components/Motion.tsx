import { createContext, use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '@/lib/reduceMotion';
import { motion } from '@/theme';

/*
 * Mocha's animation primitives, shared by every screen. Each one is transform and opacity only
 * (nothing reflows), runs on the native driver on phones, can be interrupted at any point,
 * stops when it unmounts, and under reduced motion keeps only a short fade or nothing.
 * Timings and curves come from `motion` in theme.ts.
 */

const native = Platform.OS !== 'web';
const settle = Easing.bezier(...motion.outQuint);

/**
 * Whether the screen this sits in is the one showing. Tabs stay mounted behind the current one,
 * so loops (Mocha's idle life, the typing dots) pause there instead of animating unseen.
 * Outside a tab (the sidebar, a sheet, sign-in) it is always true.
 */
const ScreenActiveContext = createContext(true);
export const ScreenActive = ScreenActiveContext;
export function useScreenActive() {
  return use(ScreenActiveContext);
}

/**
 * Brings new content in once, on mount: it rises `y` px as it fades up, and on the web can come
 * into focus from a light blur. Under reduced motion it only fades, quickly. `appear={false}`
 * renders it in place (read once, at mount), so a list can wrap every row the same way and
 * animate only the new ones without remounting the rest.
 */
export function FadeIn({
  children,
  delay = 0,
  duration = 320,
  y = 8,
  blur = false,
  appear = true,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  blur?: boolean;
  appear?: boolean;
}) {
  const [animate] = useState(appear);
  const [v] = useState(() => new Animated.Value(animate ? 0 : 1));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (!animate) return;
    const a = Animated.timing(v, {
      toValue: 1,
      duration: reduce ? motion.reduced : duration,
      delay: reduce ? 0 : delay,
      easing: settle,
      useNativeDriver: native,
    });
    a.start();
    return () => a.stop();
  }, [v, delay, duration, reduce, animate]);
  if (!animate) return <>{children}</>;
  const lift = reduce ? 0 : y;
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [lift, 0] }) }],
        ...(blur && !reduce && !native ? { filter: v.interpolate({ inputRange: [0, 1], outputRange: ['blur(4px)', 'blur(0px)'] }) } : null),
      }}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A value that runs 0 to 1 each time `key` changes, never on mount. Set to 0 before paint, so
 * the new content never shows a frame at rest first. A change mid-run restarts it from 0
 * (interruptible); unmounting, or the reduced-motion setting changing, ends it at 1.
 * `enabled` false lets changes pass without playing (data still loading into a form); it is read
 * from the render before the change, so a load that lands with its last update doesn't play.
 * `initial` (read at mount) also plays it once on mount: for a view that may be rebuilt by the
 * very change it shows.
 */
export function useReplay(key: unknown, duration: number = motion.state, enabled = true, initial = false) {
  const [v] = useState(() => new Animated.Value(initial ? 0 : 1));
  const reduce = useReduceMotion();
  const [last, setLast] = useState(key);
  const [wasEnabled, setWasEnabled] = useState(enabled);
  const [run, setRun] = useState(initial ? 1 : 0);
  if (!Object.is(last, key)) {
    setLast(key);
    if (wasEnabled) setRun((r) => r + 1);
  }
  if (wasEnabled !== enabled) setWasEnabled(enabled);
  const played = useRef(0);
  useLayoutEffect(() => {
    if (run === 0 || played.current === run) return;
    played.current = run;
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: reduce ? motion.reduced : duration, easing: settle, useNativeDriver: native });
    a.start();
    return () => {
      a.stop();
      v.setValue(1);
    };
  }, [run, v, reduce, duration]);
  return v;
}

type From = { opacity?: number; x?: number; y?: number; scale?: number; scaleX?: number };

/**
 * Replays a small settle each time `on` changes: from `from` back to rest. Movement (x, y,
 * scale) is dropped under reduced motion; an opacity change stays, quick. Settled, it is
 * exactly the plain view, so alignment never depends on it.
 */
export function Replay({ on, from, duration, initial, style, children }: { on: unknown; from: From; duration?: number; initial?: boolean; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  const v = useReplay(on, duration, true, initial);
  const reduce = useReduceMotion();
  const to = (start: number, end: number) => v.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  const transform: Record<string, Animated.AnimatedInterpolation<number>>[] = [];
  if (!reduce) {
    if (from.x) transform.push({ translateX: to(from.x, 0) });
    if (from.y) transform.push({ translateY: to(from.y, 0) });
    if (from.scale !== undefined) transform.push({ scale: to(from.scale, 1) });
    if (from.scaleX !== undefined) transform.push({ scaleX: to(from.scaleX, 1) });
  }
  const animated = {
    ...(from.opacity !== undefined ? { opacity: to(from.opacity, 1) } : null),
    ...(transform.length ? { transform: transform as unknown as ViewStyle['transform'] } : null),
  };
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/**
 * A confirmation that comes and goes: each time `key` changes (never on mount) it fades in, holds
 * `hold` ms, and fades out more quickly than it came. `shown` is true only while it's up, so
 * nothing lingers for a screen reader. Interruptible: a new change restarts the hold.
 */
export function useFlash(key: unknown, hold = 1400) {
  const [v] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  const [last, setLast] = useState(key);
  const [run, setRun] = useState(0);
  const [shown, setShown] = useState(false);
  if (!Object.is(last, key)) {
    setLast(key);
    setRun((r) => r + 1);
    setShown(true);
  }
  const played = useRef(0);
  useEffect(() => {
    if (run === 0 || played.current === run) return;
    played.current = run;
    const a = Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: reduce ? motion.reduced : motion.feedback, easing: settle, useNativeDriver: native }),
      Animated.delay(hold),
      Animated.timing(v, { toValue: 0, duration: motion.exit * 2, easing: Easing.bezier(...motion.leave), useNativeDriver: native }),
    ]);
    a.start(({ finished }) => finished && setShown(false));
    return () => {
      a.stop();
      v.setValue(0);
    };
  }, [run, v, reduce, hold]);
  return { opacity: v, shown };
}

/**
 * Content that a switch or choice shows and hides (an event's time when it isn't all day, when a
 * repeat ends). Shown by the person, it eases in, rising a few px; there from the start, or
 * filled in by a load (`animate` false while loading), it is simply there. Hidden, it goes at once.
 */
export function Reveal({ show, animate = true, children }: { show: boolean; animate?: boolean; children: React.ReactNode }) {
  const v = useReplay(show, motion.state, animate);
  const reduce = useReduceMotion();
  if (!show) return null;
  return (
    <Animated.View style={{ opacity: v, transform: reduce ? [] : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-motion.rise, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}
