import { ReactNode, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { coatColors, colors, fonts, radius, shadow, space } from '@/theme';
import { usePet, usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { focusRing } from './Form';
import { Caption, Display } from './Type';

/** Screen title on the left; on phones, the cat's coat on the right opens her profile. */
export function ScreenHeader({ title, subtitle, left, voice }: { title: string; subtitle?: string; left?: ReactNode; voice?: boolean }) {
  const insets = useSafeAreaInsets();
  const wide = useWide(); // on desktop, the profile lives in the rail
  return (
    <View style={[styles.wrap, { paddingTop: wide ? space.xl + 8 : insets.top + space.md }]}>
      <View style={{ flex: 1 }}>
        {left}
        <Display numberOfLines={1} style={voice ? styles.voiceTitle : null}>{title}</Display>
        {subtitle ? <Caption style={styles.subtitle}>{subtitle}</Caption> : null}
      </View>
      {wide ? null : <ProfileButton />}
    </View>
  );
}

/**
 * The cat's avatar: her coat, as three bands of colour taken from the Coat field. A ring of
 * the page colour lifts it off any ground (the rail, the cream). Before there is a coat to
 * show, it is Mocha's own mark instead, never an invented cat.
 */
export function PetAvatar({ size = 36, coat, ring = colors.bg }: { size?: number; coat?: string; ring?: string }) {
  const { data: pet, loading } = usePetState();
  const known = (coat ?? pet?.coat ?? '').trim();
  // While her record loads, a quiet disc: no "M" flashing before her coat appears.
  if (!known && coat === undefined && loading && !pet) {
    return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: ring === colors.rail ? colors.railRaised : colors.accentSoft }} />;
  }
  if (!known) {
    const onRail = ring === colors.rail;
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: onRail ? colors.onRail : colors.ink,
          boxShadow: `0px 0px 0px 2px ${ring}, 0px 0px 0px 3px rgba(46, 33, 26, 0.12)`,
        }}
      >
        <Text style={{ fontFamily: fonts.voiceBold, fontSize: size * 0.5, lineHeight: size * 0.62, color: onRail ? colors.ink : colors.onAccent }}>M</Text>
      </View>
    );
  }
  const [a, b, c] = coatColors(known);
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

/**
 * Phones: the rescue's latest instruction, pinned under the header where it can't be missed
 * (on desktop it lives in the rail). One line until tapped, so the conversation keeps its
 * room. Cocoa pin, never the caramel magnet: it is the rescue's word, not Mocha's suggestion.
 */
export function RescuePin({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      onPress={() => setOpen((o) => !o)}
      accessibilityRole="button"
      accessibilityLabel={`Pinned by the rescue: ${text}`}
      accessibilityHint={open ? 'Collapses the note' : 'Shows the whole note'}
      accessibilityState={{ expanded: open }}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.pinStrip, pressed && { opacity: 0.85 }, focusRing(focused)]}
    >
      <View style={styles.pinRow}>
        <View style={[styles.pin, styles.pinInline]} />
        <Text style={styles.pinText} numberOfLines={open ? undefined : 1}>
          <Text style={styles.pinLabel}>Pinned by the rescue  </Text>
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

/** Phones: the rescue's note couldn't load. Say so, rather than letting it vanish. */
export function RescuePinError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={[styles.pinStrip, styles.pinError]} accessibilityRole="alert">
      <View style={styles.pinHead}>
        <View style={styles.pin} />
        <Text style={styles.pinLabel}>Couldn’t load the rescue’s note</Text>
      </View>
      <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={10} style={({ focused }: { pressed: boolean; focused?: boolean }) => [styles.pinRetry, focusRing(focused)]}>
        <Text style={styles.pinRetryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pinError: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pinRetry: { borderRadius: 6, paddingVertical: 2 },
  pinRetryText: { fontFamily: fonts.sansBold, fontSize: 13, lineHeight: 18, color: colors.ink, textDecorationLine: 'underline' },
  voiceTitle: { fontFamily: fonts.voiceBold, letterSpacing: -0.4 },
  pinStrip: {
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.note,
    backgroundColor: colors.surface,
    boxShadow: shadow.note,
    gap: 4,
  },
  pinHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pinRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pin: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink },
  pinInline: { marginTop: 7 },
  pinLabel: { fontFamily: fonts.sansBold, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  pinText: { flex: 1, fontFamily: fonts.voice, fontSize: 15, lineHeight: 22, color: colors.ink },
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  subtitle: { marginTop: 4, fontSize: 14, lineHeight: 20 },
  avatarButton: { marginTop: 2 },
});
