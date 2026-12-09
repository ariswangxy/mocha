import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { colors, fonts } from '@/theme';

const native = Platform.OS !== 'web';
const BODY = colors.mocha;
const CREAM = colors.mochaCream;
const ROSE = colors.mochaRose;
const INK = colors.ink;
const settle = Easing.bezier(0.22, 1, 0.36, 1);
const sway = Easing.inOut(Easing.sin);

/**
 * `idle` sits and blinks; `listen` looks down at what you're typing; `think` tilts her head and
 * looks up, tail flicking; `happy` closes her eyes into smiles and lifts her tail.
 */
export type MochaMood = 'idle' | 'listen' | 'think' | 'happy';

type Box = { x: number; y: number; w: number; h: number };
const FULL: Box = { x: 0, y: 0, w: 120, h: 120 };
const HEAD: Box = { x: 26, y: 8, w: 68, h: 68 };

const GAZE: Record<MochaMood, { x: number; y: number }> = {
  idle: { x: 0, y: 0 },
  listen: { x: -0.4, y: 1.9 },
  think: { x: 1.6, y: -2.1 },
  happy: { x: 0, y: 0 },
};
const TILT: Record<MochaMood, number> = { idle: 0, listen: 4, think: -8, happy: 0 };
const TAIL: Record<MochaMood, number> = { idle: 0, listen: 0, think: 0, happy: -24 };

/** A transform origin given in the drawing's own units, as percentages of the view. */
const origin = (b: Box, x: number, y: number) => `${((x - b.x) / b.w) * 100}% ${((y - b.y) / b.h) * 100}%`;

export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => live && setReduce(r));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/**
 * Mocha, drawn: a dark cocoa cat with a cream muzzle, bib, socks and tail tip. Layers move on
 * their own (tail, breath, head, eyes), so a mood is a pose, not a new drawing. `crop="head"` is
 * the bust, for small places. `still` keeps her posed without idle loops (the rail), and reduced
 * motion does the same everywhere while moods still change. `greet` opens with a cat's slow blink.
 * `look` (-1 left to 1 right) turns her eyes and head a little toward something beside her.
 */
export function MochaCat({
  size = 112,
  mood = 'idle',
  crop = 'full',
  still = false,
  greet = false,
  look = 0,
}: {
  size?: number;
  mood?: MochaMood;
  crop?: 'full' | 'head';
  still?: boolean;
  greet?: boolean;
  look?: number;
}) {
  const box = crop === 'head' ? HEAD : FULL;
  const calm = useReduceMotion() || still;
  const greeted = useRef(!greet);
  const [v] = useState(() => ({
    sway: new Animated.Value(0),
    tail: new Animated.Value(TAIL[mood]),
    blink: new Animated.Value(1),
    gaze: new Animated.ValueXY(GAZE[mood]),
    tilt: new Animated.Value(TILT[mood]),
    happy: new Animated.Value(mood === 'happy' ? 1 : 0),
    hop: new Animated.Value(0),
    breathe: new Animated.Value(0),
    ear: new Animated.Value(0),
  }));
  const unit = size / box.w;

  // A change of mood eases into the new pose; a happy one adds a small hop.
  useEffect(() => {
    const to = (val: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(val, { toValue, duration: calm ? 0 : duration, easing: settle, useNativeDriver: native });
    const steps: Animated.CompositeAnimation[] = [
      Animated.timing(v.gaze, { toValue: { x: GAZE[mood].x + look * 1.8, y: GAZE[mood].y }, duration: calm ? 0 : 260, easing: settle, useNativeDriver: native }),
      to(v.tilt, TILT[mood] + look * 3, 420),
      to(v.tail, TAIL[mood], 480),
      to(v.happy, mood === 'happy' ? 1 : 0, 160),
    ];
    if (mood === 'happy' && !calm) {
      steps.push(
        Animated.sequence([
          Animated.timing(v.hop, { toValue: -3, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          to(v.hop, 0, 420),
        ])
      );
    }
    const a = Animated.parallel(steps);
    a.start();
    return () => a.stop();
  }, [mood, look, calm, v]);

  // Life between moods. The tail swishes lazily and then rests, like a cat's (a quick flick while
  // she thinks); she breathes; she blinks; now and then an ear flicks.
  useEffect(() => {
    if (calm) {
      v.sway.setValue(0);
      v.blink.setValue(1);
      v.breathe.setValue(0);
      v.ear.setValue(0);
      return;
    }
    const tailTo = (toValue: number, duration: number) => Animated.timing(v.sway, { toValue, duration, easing: sway, useNativeDriver: native });
    const swing = Animated.loop(
      mood === 'think'
        ? Animated.sequence([tailTo(10, 420), tailTo(-6, 420)])
        : Animated.sequence([tailTo(7, 1500), tailTo(-4, 1700), tailTo(0, 1300), Animated.delay(3800)])
    );
    const earTo = (toValue: number, duration: number) => Animated.timing(v.ear, { toValue, duration, easing: Easing.out(Easing.quad), useNativeDriver: native });
    const flick = Animated.loop(Animated.sequence([Animated.delay(6400), earTo(1, 90), earTo(0, 220), Animated.delay(5200), earTo(1, 90), earTo(0.2, 120), earTo(1, 80), earTo(0, 240)]));
    const breath = Animated.loop(
      Animated.sequence([
        Animated.timing(v.breathe, { toValue: 1, duration: 2200, easing: sway, useNativeDriver: native }),
        Animated.timing(v.breathe, { toValue: 0, duration: 2200, easing: sway, useNativeDriver: native }),
      ])
    );
    const close = (d: number) => Animated.timing(v.blink, { toValue: 0.08, duration: d, easing: Easing.in(Easing.quad), useNativeDriver: native });
    const open = (d: number) => Animated.timing(v.blink, { toValue: 1, duration: d, easing: Easing.out(Easing.quad), useNativeDriver: native });
    const blinking = Animated.loop(
      Animated.sequence([Animated.delay(3600), close(70), open(110), Animated.delay(2800), close(70), open(100), Animated.delay(130), close(70), open(110)])
    );
    // The slow blink is how a cat says it trusts you. Once, on arrival.
    const lids = greeted.current ? blinking : Animated.sequence([Animated.delay(900), close(420), Animated.delay(320), open(480), blinking]);
    greeted.current = true;
    swing.start();
    breath.start();
    lids.start();
    if (mood !== 'happy') flick.start();
    return () => {
      swing.stop();
      breath.stop();
      lids.stop();
      flick.stop();
    };
  }, [mood, calm, v]);

  const vb = `${box.x} ${box.y} ${box.w} ${box.h}`;
  const layer = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const art = { viewBox: vb, width: size, height: size };
  const tailTurn = Animated.add(v.sway, v.tail).interpolate({ inputRange: [-60, 60], outputRange: ['-60deg', '60deg'] });
  const tilt = v.tilt.interpolate({ inputRange: [-30, 30], outputRange: ['-30deg', '30deg'] });
  const breath = v.breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] });

  return (
    <View
      style={{ width: size, height: size, overflow: crop === 'head' ? 'hidden' : 'visible' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
    >
      {crop === 'full' ? (
        <>
          <Svg style={layer} {...art}>
            <Ellipse cx={60} cy={113.5} rx={32} ry={2.8} fill={INK} opacity={0.09} />
          </Svg>
          <Animated.View style={[layer, { transformOrigin: origin(box, 84, 106), transform: [{ rotate: tailTurn }] }]}>
            <Svg {...art}>
              <Path d="M82 107 C99 109 110 97 104 82" stroke={BODY} strokeWidth={8} strokeLinecap="round" fill="none" />
              <Path d="M105.6 87.5 C105.4 85.2 104.9 83.4 104 82" stroke={CREAM} strokeWidth={8} strokeLinecap="round" fill="none" />
            </Svg>
          </Animated.View>
        </>
      ) : null}

      <Animated.View style={[layer, { transformOrigin: origin(box, 60, 112), transform: [{ scaleY: breath }] }]}>
        <Svg {...art}>
          <Path d="M34 112 C30 92 38 70 60 70 C82 70 90 92 86 112 Z" fill={BODY} />
          <Path d="M51 74 C52 86 56 93 60 95 C64 93 68 86 69 74 C64 77 56 77 51 74 Z" fill={CREAM} />
          <Ellipse cx={50.5} cy={110.5} rx={7.5} ry={4.2} fill={CREAM} />
          <Ellipse cx={69.5} cy={110.5} rx={7.5} ry={4.2} fill={CREAM} />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[layer, { transformOrigin: origin(box, 60, 72), transform: [{ translateY: Animated.multiply(v.hop, unit) }, { rotate: tilt }] }]}
      >
        <Svg {...art}>
          <Path d="M37 44 L35 17 L57 33 Z" fill={BODY} stroke={BODY} strokeWidth={5} strokeLinejoin="round" />
          <Path d="M40.5 36 L40 24.5 L50.5 31.5 Z" fill={ROSE} opacity={0.6} />
        </Svg>
        <Animated.View
          style={[
            layer,
            { transformOrigin: origin(box, 74, 38), transform: [{ rotate: v.ear.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-14deg'] }) }] },
          ]}
        >
          <Svg {...art}>
            <Path d="M83 44 L85 17 L63 33 Z" fill={BODY} stroke={BODY} strokeWidth={5} strokeLinejoin="round" />
            <Path d="M79.5 36 L80 24.5 L69.5 31.5 Z" fill={ROSE} opacity={0.6} />
          </Svg>
        </Animated.View>
        <Svg style={layer} {...art}>
          <Ellipse cx={60} cy={50} rx={27} ry={23} fill={BODY} />
          <Path d="M47 59 L34 56.5 M47 62 L35 64 M73 59 L86 56.5 M73 62 L85 64" stroke={CREAM} strokeWidth={1.1} strokeLinecap="round" opacity={0.55} />
          <Path d="M48 61 C48 55 54 54 60 57 C66 54 72 55 72 61 C72 67 66 70 60 70 C54 70 48 67 48 61 Z" fill={CREAM} />
          <Path d="M57.2 56.4 Q60 55.4 62.8 56.4 Q61.6 59.2 60 59.6 Q58.4 59.2 57.2 56.4 Z" fill={ROSE} />
          <Path d="M60 59.6 L60 61.4 M60 61.4 Q57.8 63.8 55.6 62.2 M60 61.4 Q62.2 63.8 64.4 62.2" stroke={INK} strokeWidth={1.3} strokeLinecap="round" fill="none" />
        </Svg>

        <Animated.View
          style={[layer, { opacity: Animated.subtract(1, v.happy), transformOrigin: origin(box, 60, 46), transform: [{ scaleY: v.blink }] }]}
        >
          <Svg {...art}>
            <Ellipse cx={49} cy={46} rx={5.4} ry={5.8} fill={CREAM} />
            <Ellipse cx={71} cy={46} rx={5.4} ry={5.8} fill={CREAM} />
          </Svg>
          <Animated.View
            style={[layer, { transform: [{ translateX: Animated.multiply(v.gaze.x, unit) }, { translateY: Animated.multiply(v.gaze.y, unit) }] }]}
          >
            <Svg {...art}>
              <Ellipse cx={49} cy={46.5} rx={2.7} ry={3.9} fill={INK} />
              <Ellipse cx={71} cy={46.5} rx={2.7} ry={3.9} fill={INK} />
              <Ellipse cx={50.1} cy={44.6} rx={1} ry={1} fill={CREAM} />
              <Ellipse cx={72.1} cy={44.6} rx={1} ry={1} fill={CREAM} />
            </Svg>
          </Animated.View>
        </Animated.View>

        <Animated.View style={[layer, { opacity: v.happy }]}>
          <Svg {...art}>
            <Path d="M43.5 48 Q49 41.5 54.5 48 M65.5 48 Q71 41.5 76.5 48" stroke={CREAM} strokeWidth={2.6} strokeLinecap="round" fill="none" />
            <Ellipse cx={41.5} cy={56} rx={4.2} ry={2.3} fill={ROSE} opacity={0.55} />
            <Ellipse cx={78.5} cy={56} rx={4.2} ry={2.3} fill={ROSE} opacity={0.55} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * Where the drawing actually sits inside each crop's box, in its own units: from the tips of her
 * ears (stroke included) to the crop's edge (head) or her paws (full; the faint ground shadow is
 * left out). The boxes carry empty margin around her, so a `size` of 40 draws less than 40px of cat.
 */
const ART: Record<'head' | 'full', Box> = {
  head: { x: 32.5, y: 14.5, w: 55, h: 61.5 },
  full: { x: 32.5, y: 14.5, w: 78, h: 100.2 },
};

/**
 * Mocha sized by what you see: her visible artwork is `height` px tall, and the layout box is
 * exactly that height, the empty margin of the drawing's box trimmed away. The head is also
 * trimmed to its visible width, so a gap beside it is measured from her cheek, not from padding.
 * The full figure keeps her box's width, so she stays centred on her body rather than her tail.
 * No container, background or shadow: just her.
 */
export function MochaFigure({ height, crop = 'full', ...props }: { height: number; crop?: 'full' | 'head' } & Omit<React.ComponentProps<typeof MochaCat>, 'size' | 'crop'>) {
  const box = crop === 'head' ? HEAD : FULL;
  const art = ART[crop];
  const size = (height * box.h) / art.h; // the drawing's box, scaled so the art is `height` tall
  const unit = size / box.h;
  const width = crop === 'head' ? art.w * unit : size;
  return (
    <View style={{ width, height }} pointerEvents="none">
      <View style={{ position: 'absolute', top: -(art.y - box.y) * unit, left: crop === 'head' ? -(art.x - box.x) * unit : 0 }}>
        <MochaCat size={size} crop={crop} {...props} />
      </View>
    </View>
  );
}

/** The visible width of her head at a given visible height. */
export const headWidth = (height: number) => (height * ART.head.w) / ART.head.h;

/**
 * Mocha asleep, curled into a loaf with her tail tucked round: what an empty day looks like.
 * She breathes, and a small "z" drifts up; under reduced motion she simply sleeps.
 */
export function MochaNap({ width = 96 }: { width?: number }) {
  const height = (width * 72) / 120;
  const calm = useReduceMotion();
  const [breathe] = useState(() => new Animated.Value(0));
  const [z] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (calm) return;
    const loop = Animated.parallel([
      Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 1900, easing: sway, useNativeDriver: native }),
          Animated.timing(breathe, { toValue: 0, duration: 1900, easing: sway, useNativeDriver: native }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(z, { toValue: 1, duration: 2800, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          Animated.delay(900),
        ])
      ),
    ]);
    loop.start();
    return () => loop.stop();
  }, [calm, breathe, z]);
  const layer = { position: 'absolute' as const, left: 0, top: 0, width, height };
  const art = { viewBox: '0 0 120 72', width, height };
  const unit = width / 120;
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none">
      <Svg style={layer} {...art}>
        <Ellipse cx={62} cy={68} rx={46} ry={2.8} fill={INK} opacity={0.09} />
      </Svg>
      <Animated.View
        style={[layer, { transformOrigin: '50% 94%', transform: [{ scaleY: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }] }]}
      >
        <Svg {...art}>
          <Path d="M24 67 C20 45 42 32 68 32 C92 32 106 46 102 67 Z" fill={BODY} />
          <Path d="M98 62 C106 69 84 72 62 69" stroke={BODY} strokeWidth={7} strokeLinecap="round" fill="none" />
          <Path d="M67 69.6 C65.4 69.5 63.8 69.3 62 69" stroke={CREAM} strokeWidth={7} strokeLinecap="round" fill="none" />
          <Path d="M23 43 L21 25 L37 35 Z" fill={BODY} stroke={BODY} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M45 34 L55 25 L55.5 43 Z" fill={BODY} stroke={BODY} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M25.5 38 L25 29.5 L33 34.5 Z" fill={ROSE} opacity={0.6} />
          <Path d="M48.5 34.5 L53 30 L53.3 38 Z" fill={ROSE} opacity={0.6} />
          <Ellipse cx={38} cy={51} rx={20} ry={17} fill={BODY} />
          <Path d="M29 58 C29 53.5 33.5 53 38 55 C42.5 53 47 53.5 47 58 C47 62.5 42.5 64.5 38 64.5 C33.5 64.5 29 62.5 29 58 Z" fill={CREAM} />
          <Path d="M36 54.6 Q38 53.9 40 54.6 Q39.1 56.6 38 56.9 Q36.9 56.6 36 54.6 Z" fill={ROSE} />
          <Path d="M27.5 48 Q31 50.6 34.5 48 M41.5 48 Q45 50.6 48.5 48" stroke={CREAM} strokeWidth={2.2} strokeLinecap="round" fill="none" />
          <Ellipse cx={33} cy={67} rx={7} ry={3} fill={CREAM} />
          <Ellipse cx={45} cy={67.3} rx={6} ry={2.7} fill={CREAM} />
        </Svg>
      </Animated.View>
      {calm ? null : (
        <Animated.Text
          style={{
            position: 'absolute',
            left: 54 * unit,
            top: 8 * unit,
            fontFamily: fonts.sansBold,
            fontSize: Math.max(10, 13 * unit),
            color: colors.ink2,
            opacity: z.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 0.9, 0.6, 0] }),
            transform: [
              { translateY: z.interpolate({ inputRange: [0, 1], outputRange: [6 * unit, -8 * unit] }) },
              { translateX: z.interpolate({ inputRange: [0, 1], outputRange: [0, 6 * unit] }) },
            ],
          }}
        >
          z
        </Animated.Text>
      )}
    </View>
  );
}
