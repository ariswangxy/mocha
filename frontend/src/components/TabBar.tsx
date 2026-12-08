import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { router, type Tabs } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useWide } from '@/lib/useWide';
import { colors, fonts, layout, shadow, space } from '@/theme';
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
        const color = focused ? colors.ink : colors.muted;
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
      </View>
      <View style={styles.nav}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = (descriptors[route.key].options.title ?? route.name) as string;
          const color = focused ? colors.ink : colors.ink2;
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
  // Lovable's header: translucent white with a 24px backdrop blur and a hairline.
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(251, 250, 248, 0.86)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(24px)' } as object) : null),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
    paddingTop: 10,
  },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 0.1 },
  sidebar: {
    width: layout.sidebar,
    backgroundColor: colors.backdrop,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.hairline,
    paddingHorizontal: 12,
    paddingTop: space.lg,
    paddingBottom: 12,
  },
  brand: { paddingHorizontal: 12, gap: 4 },
  brandName: { fontSize: 24, lineHeight: 28, letterSpacing: -0.72 },
  nav: { marginTop: space.lg, gap: 2, flex: 1 },
  // Menu items: 36px rows with 10px corners; the chosen one is a raised white chip.
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, height: 36, borderRadius: 10 },
  navItemOn: { backgroundColor: colors.surface, boxShadow: shadow.surface },
  navItemHover: { backgroundColor: colors.hover },
  navLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  navLabelOn: { fontFamily: fonts.sansMedium },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 14 },
});
