import { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { coatColors, colors, space } from '@/theme';
import { usePet } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { focusRing } from './Form';
import { Caption, Display } from './Type';

/** Screen title on the left; on phones, the cat's coat on the right opens her profile. */
export function ScreenHeader({ title, subtitle, left }: { title: string; subtitle?: string; left?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const wide = useWide(); // on desktop, the profile lives in the rail
  return (
    <View style={[styles.wrap, { paddingTop: wide ? space.xl + 8 : insets.top + space.md }]}>
      <View style={{ flex: 1 }}>
        {left}
        <Display numberOfLines={1}>{title}</Display>
        {subtitle ? <Caption style={styles.subtitle}>{subtitle}</Caption> : null}
      </View>
      {wide ? null : <ProfileButton />}
    </View>
  );
}

/**
 * The cat's avatar: her coat, as three bands of colour taken from the Coat field. A ring of
 * the page colour lifts it off any ground (the rail, the cream).
 */
export function PetAvatar({ size = 36, coat, ring = colors.bg }: { size?: number; coat?: string; ring?: string }) {
  const pet = usePet();
  const [a, b, c] = coatColors(coat ?? pet?.coat);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: b,
        backgroundImage: `linear-gradient(118deg, ${a} 0%, ${a} 30%, ${b} 30%, ${b} 52%, ${c} 52%, ${c} 70%, ${b} 70%, ${b} 100%)`,
        boxShadow: `0px 0px 0px 2px ${ring}, 0px 0px 0px 3px rgba(46, 33, 26, 0.12)`,
      }}
    />
  );
}

function ProfileButton() {
  const pet = usePet();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={pet?.name ? `${pet.name}'s profile, memory and settings` : 'Profile, memory and settings'}
      hitSlop={12}
      onPress={() => {
        Haptics.selectionAsync();
        router.push('/profile');
      }}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.avatarButton, pressed && { opacity: 0.7 }, focusRing(focused), Platform.OS === 'web' && { borderRadius: 20 }]}
    >
      <PetAvatar size={38} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  subtitle: { marginTop: 4, fontSize: 14, lineHeight: 20 },
  avatarButton: { marginTop: 2 },
});
