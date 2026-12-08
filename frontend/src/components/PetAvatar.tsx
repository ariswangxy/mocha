import { View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { usePetState } from '@/lib/pet';
import { coatColors, colors } from '@/theme';

/**
 * The cat's avatar: her face, drawn in her own coat (from the profile's coat field: a tabby gets
 * stripes, a tuxedo a white cheek), with amber eyes. The same on the rail, the phone header and
 * her profile. A ring of the ground colour and a hairline beyond lift it off any surface (`ring`
 * is the colour it sits on). While her record loads it is a plain disc, so nothing flashes in.
 */
export function PetAvatar({ size = 36, ring = colors.bg }: { size?: number; ring?: string }) {
  const { data: pet, loading } = usePetState();
  const disc = { width: size, height: size };
  if (loading && !pet) return <View className="bg-secondary rounded-full" style={disc} />;
  const [coat, patch, stripe] = coatColors(pet?.coat);
  return (
    <View
      className="bg-secondary overflow-hidden rounded-full"
      style={[disc, { boxShadow: `0px 0px 0px 2px ${ring}, 0px 0px 0px 3px ${colors.hairline}` }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d="M16 33 L14.5 13 L29 23 Z" fill={coat} stroke={coat} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M48 33 L49.5 13 L35 23 Z" fill={coat} stroke={coat} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M18.5 28.5 L18 18.5 L25.5 23.5 Z" fill={colors.mochaRose} opacity={0.55} />
        <Path d="M45.5 28.5 L46 18.5 L38.5 23.5 Z" fill={colors.mochaRose} opacity={0.55} />
        <Ellipse cx={32} cy={39} rx={20} ry={17} fill={coat} />
        <Path d="M22 49 C22 43 27 41.5 32 44 C37 41.5 42 43 42 49 C42 54 37 56 32 56 C27 56 22 54 22 49 Z" fill={patch} />
        <Path
          d="M32 24 L32 30 M27 25 L28.4 30.4 M37 25 L35.6 30.4 M13 37 L18.5 38.5 M13.5 42 L18.5 42 M51 37 L45.5 38.5 M50.5 42 L45.5 42"
          stroke={stripe}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Ellipse cx={25} cy={38} rx={3.4} ry={3.6} fill="#E7B75A" />
        <Ellipse cx={39} cy={38} rx={3.4} ry={3.6} fill="#E7B75A" />
        <Ellipse cx={25} cy={38.2} rx={1.1} ry={2.9} fill={colors.ink} />
        <Ellipse cx={39} cy={38.2} rx={1.1} ry={2.9} fill={colors.ink} />
        <Path d="M30 44.5 Q32 43.7 34 44.5 Q33.1 46.4 32 46.7 Q30.9 46.4 30 44.5 Z" fill={colors.mochaRose} />
      </Svg>
    </View>
  );
}
