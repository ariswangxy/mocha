import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg from 'react-native-svg';
import { useScreenActive } from '@/components/Motion';
import { colors, fonts } from '@/theme';
import type { CatAppearance } from '@/lib/catAppearance';
import { useReduceMotion } from '@/lib/reduceMotion';
import { BodyArt, EarArt, EyeArt, FaceArt, GroundShadow, HappyArt, PupilArt, SleepArt, TailArt } from './CatLayers';

const native = Platform.OS !== 'web';
const settle = Easing.bezier(0.22, 1, 0.36, 1);
const sway = Easing.inOut(Easing.sin);

/**
 * `idle` sits and blinks; `listen` looks down at what you're typing; `think` tilts her head and
 * looks up, tail flicking; `happy` closes her eyes into smiles and lifts her tail; `sleep` closes
 * her eyes, lowers her head and breathes slow and deep, tail at rest.
 */
export type CatMood = 'idle' | 'listen' | 'think' | 'happy' | 'sleep';

/**
 * How much of her a drawing shows: `full` sits, tail and all; `head` is the bust, for small
 * places; `portrait` is her head and shoulders framed for a round avatar.
 */
export type CatCrop = 'full' | 'head' | 'portrait';

type Box = { x: number; y: number; w: number; h: number };
const BOXES: Record<CatCrop, Box> = {
  full: { x: 0, y: 0, w: 120, h: 120 },
  head: { x: 26, y: 8, w: 68, h: 68 },
  // Her head two-thirds of the disc's width, ears clear of the top, shoulders at the foot.
  portrait: { x: 17, y: -2.5, w: 86, h: 86 },
};

const GAZE: Record<CatMood, { x: number; y: number }> = {
  idle: { x: 0, y: 0 },
  listen: { x: -0.4, y: 1.9 },
  think: { x: 1.6, y: -2.1 },
  happy: { x: 0, y: 0 },
  sleep: { x: 0, y: 1.5 },
};
const TILT: Record<CatMood, number> = { idle: 0, listen: 4, think: -8, happy: 0, sleep: 7 };
const TAIL: Record<CatMood, number> = { idle: 0, listen: 0, think: 0, happy: -24, sleep: 14 };
/** How far her head sinks when she sleeps, in drawing units. */
const DROOP = 2.6;
/** Closed-eye drawings (smiles, lids) fade in once the open eyes are a slit, and over it, so the face is never eyeless. */
const SECOND_HALF = { inputRange: [0.4, 0.55], outputRange: [0, 1], extrapolate: 'clamp' as const };

/** A transform origin given in the drawing's own units, as percentages of the view. */
const origin = (b: Box, x: number, y: number) => `${((x - b.x) / b.w) * 100}% ${((y - b.y) / b.h) * 100}%`;

export type CatCharacterProps = {
  /** What she looks like (lib/catAppearance). Changing it repaints her without restarting her motion. */
  appearance: CatAppearance;
  size?: number;
  mood?: CatMood;
  crop?: CatCrop;
  still?: boolean;
  greet?: boolean;
  look?: number;
  /**
   * Doze off after this many ms with nothing changing (mood, look, appearance); anything changing
   * wakes her. Leave out to keep her awake.
   */
  doze?: number;
};

/**
 * The cat, animated: one rig for every coat. Layers move on their own (tail, breath, head, ear,
 * eyes), so a mood is a pose, not a new drawing; what each layer looks like comes from
 * `appearance` (CatLayers). `still` keeps her posed without idle loops (the rail), and reduced
 * motion does the same everywhere while moods still change. `greet` opens with a cat's slow
 * blink. `look` (-1 left to 1 right) turns her eyes and head a little toward something beside her.
 */
export function CatCharacter({ appearance: a, size = 112, mood: asked = 'idle', crop = 'full', still = false, greet = false, look = 0, doze }: CatCharacterProps) {
  const box = BOXES[crop];
  // Left alone long enough, she falls asleep; any change wakes her (the pose eases back).
  // Each change makes a new wake key; she's asleep only while the key she dozed off under is current.
  const wake = useMemo(() => ({ doze, asked, look, a }), [doze, asked, look, a]);
  const [dozedUnder, setDozedUnder] = useState<typeof wake | null>(null);
  useEffect(() => {
    if (wake.doze == null || wake.asked === 'sleep') return;
    const t = setTimeout(() => setDozedUnder(wake), wake.doze);
    return () => clearTimeout(t);
  }, [wake]);
  const mood: CatMood = dozedUnder === wake ? 'sleep' : asked;
  // The sleeping eyes are drawn only for a cat that can sleep, so the others keep their exact drawing.
  const sleeps = doze != null || asked === 'sleep';
  const calm = useReduceMotion() || still;
  // Her idle life only runs where she can be seen: a hidden tab keeps her posed.
  const active = useScreenActive();
  const greeted = useRef(!greet);
  const [v] = useState(() => ({
    sway: new Animated.Value(0),
    tail: new Animated.Value(TAIL[mood]),
    blink: new Animated.Value(1),
    gaze: new Animated.ValueXY(GAZE[mood]),
    tilt: new Animated.Value(TILT[mood]),
    happy: new Animated.Value(mood === 'happy' ? 1 : 0),
    sleep: new Animated.Value(mood === 'sleep' ? 1 : 0),
    droop: new Animated.Value(mood === 'sleep' ? DROOP : 0),
    z: new Animated.Value(0),
    hop: new Animated.Value(0),
    breathe: new Animated.Value(0),
    ear: new Animated.Value(0),
  }));
  // How far the open eyes are closed, whether into smiles or sleep.
  const [shut] = useState(() => Animated.add(v.happy, v.sleep));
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
      // Falling asleep is slow (lids, then the head sinks); waking is quicker.
      to(v.sleep, mood === 'sleep' ? 1 : 0, mood === 'sleep' ? 900 : 220),
      to(v.droop, mood === 'sleep' ? DROOP : 0, mood === 'sleep' ? 1400 : 360),
    ];
    if (mood === 'happy' && !calm) {
      steps.push(
        Animated.sequence([
          Animated.timing(v.hop, { toValue: -3, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          to(v.hop, 0, 420),
        ])
      );
    }
    const anim = Animated.parallel(steps);
    anim.start();
    return () => anim.stop();
  }, [mood, look, calm, v]);

  // Life between moods. The tail swishes lazily and then rests, like a cat's (a quick flick while
  // she thinks); she breathes; she blinks; now and then an ear flicks.
  useEffect(() => {
    if (calm || !active) {
      v.sway.setValue(0);
      v.blink.setValue(1);
      v.breathe.setValue(0);
      v.ear.setValue(0);
      return;
    }
    const breatheIn = (toValue: number, duration: number) => Animated.timing(v.breathe, { toValue, duration, easing: sway, useNativeDriver: native });
    if (mood === 'sleep') {
      // Asleep: slow, deep breaths, a "z" drifting up now and then, and the odd ear twitch.
      v.sway.setValue(0);
      v.blink.setValue(1);
      const slumber = Animated.loop(Animated.sequence([breatheIn(1.5, 3200), breatheIn(0, 3200)]));
      const zs = Animated.loop(
        Animated.sequence([
          Animated.timing(v.z, { toValue: 1, duration: 3000, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          Animated.timing(v.z, { toValue: 0, duration: 0, useNativeDriver: native }),
          Animated.delay(1600),
        ])
      );
      const earTo = (toValue: number, duration: number) => Animated.timing(v.ear, { toValue, duration, easing: Easing.out(Easing.quad), useNativeDriver: native });
      const twitch = Animated.loop(Animated.sequence([Animated.delay(9000), earTo(0.7, 90), earTo(0, 260)]));
      slumber.start();
      zs.start();
      twitch.start();
      return () => {
        slumber.stop();
        zs.stop();
        twitch.stop();
        v.z.setValue(0);
      };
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
  }, [mood, calm, active, v]);

  const vb = `${box.x} ${box.y} ${box.w} ${box.h}`;
  const layer = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const art = { viewBox: vb, width: size, height: size };
  const tailTurn = Animated.add(v.sway, v.tail).interpolate({ inputRange: [-60, 60], outputRange: ['-60deg', '60deg'] });
  const tilt = v.tilt.interpolate({ inputRange: [-30, 30], outputRange: ['-30deg', '30deg'] });
  const breath = v.breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02], extrapolate: 'extend' });

  return (
    <View
      style={{ width: size, height: size, overflow: crop === 'full' ? 'visible' : 'hidden' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
    >
      {crop === 'full' ? (
        <>
          <Svg style={layer} {...art}>
            <GroundShadow a={a} />
          </Svg>
          <Animated.View style={[layer, { transformOrigin: origin(box, 84, 106), transform: [{ rotate: tailTurn }] }]}>
            <Svg {...art}>
              <TailArt a={a} />
            </Svg>
          </Animated.View>
        </>
      ) : null}

      <Animated.View style={[layer, { transformOrigin: origin(box, 60, 112), transform: [{ scaleY: breath }] }]}>
        <Svg {...art}>
          <BodyArt a={a} />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[layer, { transformOrigin: origin(box, 60, 72), transform: [{ translateY: Animated.multiply(Animated.add(v.hop, v.droop), unit) }, { rotate: tilt }] }]}
      >
        <Svg {...art}>
          <EarArt a={a} side="left" />
        </Svg>
        <Animated.View
          style={[
            layer,
            { transformOrigin: origin(box, 74, 38), transform: [{ rotate: v.ear.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-14deg'] }) }] },
          ]}
        >
          <Svg {...art}>
            <EarArt a={a} side="right" />
          </Svg>
        </Animated.View>
        <Svg style={layer} {...art}>
          <FaceArt a={a} />
        </Svg>

        <Animated.View
          style={[
            layer,
            {
              // The open eyes squint to a slit before the smiles or lids appear, and the slit fades only
              // as they arrive: pupils never show over a closed eye, and the face is never eyeless.
              opacity: shut.interpolate({ inputRange: [0, 0.5, 0.6], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
              transformOrigin: origin(box, 60, 46),
              transform: [{ scaleY: Animated.multiply(v.blink, shut.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0.12], extrapolate: 'clamp' })) }],
            },
          ]}
        >
          <Svg {...art}>
            <EyeArt a={a} />
          </Svg>
          <Animated.View
            style={[layer, { transform: [{ translateX: Animated.multiply(v.gaze.x, unit) }, { translateY: Animated.multiply(v.gaze.y, unit) }] }]}
          >
            <Svg {...art}>
              <PupilArt a={a} />
            </Svg>
          </Animated.View>
        </Animated.View>

        <Animated.View style={[layer, { opacity: v.happy.interpolate(SECOND_HALF) }]}>
          <Svg {...art}>
            <HappyArt a={a} />
          </Svg>
        </Animated.View>
        {sleeps ? (
          <Animated.View
            // Woken into a smile, the lids give way as the smiles arrive rather than sit under them.
            style={[layer, { opacity: Animated.multiply(v.sleep.interpolate(SECOND_HALF), v.happy.interpolate({ ...SECOND_HALF, outputRange: [1, 0] })) }]}
          >
            <Svg {...art}>
              <SleepArt a={a} />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
      {sleeps && crop === 'full' && !calm ? (
        <Animated.Text
          style={{
            position: 'absolute',
            left: (86 - box.x) * unit,
            top: (22 - box.y) * unit,
            fontFamily: fonts.sansBold,
            fontSize: Math.max(10, 11 * unit),
            color: colors.ink2,
            opacity: Animated.multiply(v.sleep, v.z.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 0.85, 0.55, 0] })),
            transform: [
              { translateY: v.z.interpolate({ inputRange: [0, 1], outputRange: [4 * unit, -10 * unit] }) },
              { translateX: v.z.interpolate({ inputRange: [0, 1], outputRange: [0, 5 * unit] }) },
            ],
          }}
        >
          z
        </Animated.Text>
      ) : null}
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
 * The cat sized by what you see: her visible artwork is `height` px tall, and the layout box is
 * exactly that height, the empty margin of the drawing's box trimmed away. The head is also
 * trimmed to its visible width, so a gap beside it is measured from her cheek, not from padding.
 * The full figure keeps her box's width, so she stays centred on her body rather than her tail.
 * No container, background or shadow: just her.
 */
export function CatFigure({ height, crop = 'full', ...props }: { height: number; crop?: 'full' | 'head' } & Omit<CatCharacterProps, 'size' | 'crop'>) {
  const box = BOXES[crop];
  const art = ART[crop];
  const size = (height * box.h) / art.h; // the drawing's box, scaled so the art is `height` tall
  const unit = size / box.h;
  const width = crop === 'head' ? art.w * unit : size;
  return (
    <View style={{ width, height }} pointerEvents="none">
      <View style={{ position: 'absolute', top: -(art.y - box.y) * unit, left: crop === 'head' ? -(art.x - box.x) * unit : 0 }}>
        <CatCharacter size={size} crop={crop} {...props} />
      </View>
    </View>
  );
}

/** The visible width of her head at a given visible height. */
export const headWidth = (height: number) => (height * ART.head.w) / ART.head.h;
