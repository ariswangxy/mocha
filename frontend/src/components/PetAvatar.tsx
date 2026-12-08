import { View } from 'react-native';
import { Cat } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { usePetState } from '@/lib/pet';
import { colors } from '@/theme';

/**
 * The cat's avatar: a neutral cat in a warm disc, the same on the rail, the phone header and her
 * profile. A ring of the ground colour and a hairline beyond lift it off any surface (`ring` is
 * the colour it sits on). While her record loads it is a plain disc, so nothing flashes in.
 */
export function PetAvatar({ size = 36, ring = colors.bg }: { size?: number; ring?: string }) {
  const { data: pet, loading } = usePetState();
  const disc = { width: size, height: size };
  if (loading && !pet) return <View className="bg-secondary rounded-full" style={disc} />;
  return (
    <View
      className="bg-secondary items-center justify-center rounded-full"
      style={[disc, { boxShadow: `0px 0px 0px 2px ${ring}, 0px 0px 0px 3px ${colors.hairline}` }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon as={Cat} size={Math.round(size * 0.5)} strokeWidth={1.75} className="text-ink-2" />
    </View>
  );
}
