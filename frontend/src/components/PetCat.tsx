import { View } from 'react-native';
import { usePetAppearance, usePetState } from '@/lib/pet';
import { colors } from '@/theme';
import { CatCharacter, CatFigure, type CatCharacterProps } from './CatCharacter';

/**
 * The foster cat, drawn: the shared character rig in her own coat (from her profile), so the cat
 * in the chat, on the rail and on her page is visibly her. Mocha the brand keeps MochaCat.
 */
export function PetCat(props: Omit<CatCharacterProps, 'appearance'>) {
  return <CatCharacter appearance={usePetAppearance()} {...props} />;
}

/** The foster cat sized by what you see (see CatFigure). */
export function PetFigure(props: Omit<React.ComponentProps<typeof CatFigure>, 'appearance'>) {
  return <CatFigure appearance={usePetAppearance()} {...props} />;
}

/**
 * Her avatar: the character's head and shoulders in a disc, in her coat. The same everywhere (the
 * rail, the phone header, her page), and the same drawing as the chat's cat. `alive` lets her
 * blink and flick an ear (her page); elsewhere she holds still. A ring of the ground colour and a
 * hairline beyond lift it off any surface (`ring` is the colour it sits on). While her record
 * first loads it is a plain disc, so no other cat flashes in before her.
 */
export function PetAvatar({ size = 36, ring = colors.bg, alive = false }: { size?: number; ring?: string; alive?: boolean }) {
  const { data: pet, loading } = usePetState();
  const appearance = usePetAppearance();
  const disc = { width: size, height: size };
  if (loading && !pet) return <View className="bg-secondary rounded-full" style={disc} />;
  return (
    <View
      className="bg-secondary overflow-hidden rounded-full"
      style={[disc, { boxShadow: `0px 0px 0px 2px ${ring}, 0px 0px 0px 3px ${colors.hairline}` }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <CatCharacter appearance={appearance} size={size} crop="portrait" still={!alive} />
    </View>
  );
}
