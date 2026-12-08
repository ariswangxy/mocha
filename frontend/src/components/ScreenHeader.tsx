import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { colors, fonts, shadow, space } from '@/theme';
import { api } from '@/lib/api';
import { useData } from '@/lib/store';
import { useWide } from '@/lib/useWide';
import { Caption, Display } from './Type';

/** Screen title on the left, the cat's profile button on the right. */
export function ScreenHeader({ title, subtitle, left }: { title: string; subtitle?: string; left?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const wide = useWide(); // on desktop, the profile lives in the sidebar
  return (
    <View style={[styles.wrap, { paddingTop: wide ? space.xl : insets.top + space.sm }]}>
      <View style={{ flex: 1 }}>
        {left}
        <Display numberOfLines={1}>{title}</Display>
        {subtitle ? <Caption style={styles.subtitle}>{subtitle}</Caption> : null}
      </View>
      {wide ? null : <ProfileButton />}
    </View>
  );
}

/** The cat's initial in a soft circle (a person icon until the cat has a name). */
export function PetAvatar() {
  const { versions } = useData();
  const [initial, setInitial] = useState<string>('');
  useEffect(() => {
    api.getPet().then((p) => setInitial(p.name.trim().charAt(0).toUpperCase())).catch(() => {});
  }, [versions.pet]);
  return (
    <View style={styles.avatar}>
      {initial ? <Text style={styles.initial}>{initial}</Text> : <Feather name="user" size={16} color={colors.ink} />}
    </View>
  );
}

function ProfileButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Profile, memory and settings"
      hitSlop={12}
      onPress={() => {
        Haptics.selectionAsync();
        router.push('/profile');
      }}
      style={({ pressed }) => [styles.avatarButton, pressed && { opacity: 0.6 }]}
    >
      <PetAvatar />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    backgroundColor: colors.bg,
  },
  subtitle: { marginTop: 4, fontSize: 14, lineHeight: 20 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    boxShadow: shadow.buttonNeutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarButton: { marginTop: 4 },
  initial: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
});
