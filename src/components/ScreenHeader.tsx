import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { colors, fonts, space } from '@/theme';
import { api } from '@/lib/api';
import { useData } from '@/lib/store';
import { Caption, Display } from './Type';

/** Screen title on the left, the cat's profile button on the right. */
export function ScreenHeader({ title, subtitle, left }: { title: string; subtitle?: string; left?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + space.sm }]}>
      <View style={{ flex: 1 }}>
        {left}
        <Display numberOfLines={1}>{title}</Display>
        {subtitle ? <Caption style={styles.subtitle}>{subtitle}</Caption> : null}
      </View>
      <ProfileButton />
    </View>
  );
}

function ProfileButton() {
  const { versions } = useData();
  const [initial, setInitial] = useState<string>('');
  useEffect(() => {
    api.getPet().then((p) => setInitial(p.name.trim().charAt(0).toUpperCase())).catch(() => {});
  }, [versions.pet]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Profile, memory and settings"
      hitSlop={12}
      onPress={() => {
        Haptics.selectionAsync();
        router.push('/profile');
      }}
      style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.6 }]}
    >
      {initial ? <Text style={styles.initial}>{initial}</Text> : <Feather name="user" size={16} color={colors.accentText} />}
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
  subtitle: { marginTop: 2 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  initial: { fontFamily: fonts.serifMedium, fontSize: 17, color: colors.accentText, marginTop: -1 },
});
