import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { useScreenActive } from '@/components/Motion';
import { MOCHA } from '@/lib/catAppearance';
import { useReduceMotion } from '@/lib/reduceMotion';
import { colors, fonts } from '@/theme';
import { CatCharacter, CatFigure, type CatCharacterProps, type CatMood } from './CatCharacter';

export { headWidth } from './CatCharacter';

const native = Platform.OS !== 'web';
const BODY = colors.mocha;
const CREAM = colors.mochaCream;
const ROSE = colors.mochaRose;
const INK = colors.ink;
const sway = Easing.inOut(Easing.sin);

export type MochaMood = CatMood;

/**
 * Mocha, the brand's cat: a dark cocoa cat with a cream muzzle, bib, socks and tail tip. The
 * shared character rig in her own appearance, always: the mark, the landing page and anywhere
 * Mocha herself (not the foster cat) is meant. `crop="head"` is the bust, for small places.
 */
export function MochaCat(props: Omit<CatCharacterProps, 'appearance' | 'crop'> & { crop?: 'full' | 'head' }) {
  return <CatCharacter appearance={MOCHA} {...props} />;
}

/** Mocha sized by what you see (see CatFigure). */
export function MochaFigure(props: Omit<React.ComponentProps<typeof CatFigure>, 'appearance'>) {
  return <CatFigure appearance={MOCHA} {...props} />;
}

/**
 * Mocha asleep, curled into a loaf with her tail tucked round: what an empty day looks like.
 * She breathes, and a small "z" drifts up; under reduced motion she simply sleeps.
 */
export function MochaNap({ width = 96 }: { width?: number }) {
  const height = (width * 72) / 120;
  const calm = useReduceMotion();
  const active = useScreenActive();
  const [breathe] = useState(() => new Animated.Value(0));
  const [z] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (calm || !active) return;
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
  }, [calm, active, breathe, z]);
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
