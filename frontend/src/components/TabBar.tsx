import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { router, type Tabs } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useWide } from '@/lib/useWide';
import { colors, fonts, layout, radius, space } from '@/theme';
import { PetAvatar } from './ScreenHeader';
import { Caption, Display } from './Type';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  index: 'message-circle',
  calendar: 'calendar',
  tasks: 'check-circle',
};

/** A quiet bottom bar: thin icons, small labels, one hairline. On desktop, a sidebar. */
export function TabBar(props: BottomTabBarProps) {
  return useWide() ? <Sidebar {...props} /> : <BottomBar {...props} />;
}

function BottomBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = (options.title ?? route.name) as string;
        const color = focused ? colors.accentText : colors.ink2;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                Haptics.selectionAsync();
                navigateToTab(route.key);
              }
            }}
            style={styles.item}
          >
            <Feather name={ICONS[route.name] ?? 'circle'} size={21} color={color} />
            <Text style={[styles.label, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Desktop navigation: the name at the top, the three sections, and the profile at the bottom. */
function Sidebar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { state: auth } = useAuth();
  const who = auth.status === 'signedIn' ? (auth.demo ? 'Demo' : auth.username) : '';
  return (
    <View style={styles.sidebar} accessibilityRole="tablist">
      <View style={styles.brand}>
        <Display style={styles.brandName}>Mocha</Display>
        <Caption>Your first foster. You’re not alone.</Caption>
      </View>
      <View style={styles.nav}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = (descriptors[route.key].options.title ?? route.name) as string;
          const color = focused ? colors.accentText : colors.ink2;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={({ pressed, hovered }) => [
                styles.navItem,
                focused ? styles.navItemOn : (hovered || pressed) && styles.navItemHover,
              ]}
            >
              <Feather name={ICONS[route.name] ?? 'circle'} size={18} color={color} />
              <Text style={[styles.navLabel, { color }, focused && styles.navLabelOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile, memory and settings"
        onPress={() => router.push('/profile')}
        style={({ pressed, hovered }) => [styles.profile, (hovered || pressed) && styles.navItemHover]}
      >
        <PetAvatar />
        <View style={{ flex: 1 }}>
          <Text style={styles.navLabel}>Profile</Text>
          {who ? <Caption numberOfLines={1}>{who}</Caption> : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: layout.sidebar,
    backgroundColor: colors.backdrop,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.hairline,
    paddingHorizontal: space.md,
    paddingTop: space.xl,
    paddingBottom: space.md,
  },
  brand: { paddingHorizontal: 12, gap: 2 },
  brandName: { fontSize: 30, lineHeight: 36 },
  nav: { marginTop: space.xl, gap: 4, flex: 1 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, height: 42, borderRadius: radius.sm },
  navItemOn: { backgroundColor: colors.accentSoft },
  navItemHover: { backgroundColor: 'rgba(31, 36, 48, 0.04)' },
  navLabel: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  navLabelOn: { fontFamily: fonts.sansBold },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.sm },
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
    paddingTop: 10,
  },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 0.3 },
});
