import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { router, type Tabs } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { petSubtitle, useMemoriesState, usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { colors, fonts, layout, space, type } from '@/theme';
import { focusRing } from './Form';
import { PetAvatar } from './ScreenHeader';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  index: 'message-circle',
  calendar: 'calendar',
  tasks: 'check-circle',
};

/** Phones: a cream bar with one hairline. Desktop: the oatmeal rail. */
export function TabBar(props: BottomTabBarProps) {
  return useWide() ? <Rail {...props} /> : <BottomBar {...props} />;
}

function BottomBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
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
              if (!focused && !event.defaultPrevented) {
                Haptics.selectionAsync();
                navigateToTab(route.key);
              }
            }}
            style={({ focused: f }: { pressed: boolean; focused?: boolean }) => [styles.item, focusRing(f)]}
          >
            <Feather name={ICONS[route.name] ?? 'circle'} size={21} color={color} />
            <Text style={[styles.label, { color }, focused && styles.labelOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Desktop: the oatmeal rail. Whose home this is (the cat's name plate), the three places,
 * the rescue's latest instruction pinned where it can't be missed, and the profile.
 */
function Rail({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { state: auth } = useAuth();
  const petState = usePetState();
  const pet = petState.data;
  const memoriesState = useMemoriesState();
  const pinned = memoriesState.data?.find((m) => m.category === 'instruction');
  // Until the first load settles the plate holds its shape, so it never flashes "Mocha"
  // before her name arrives.
  const plateLoading = petState.loading && !pet;
  const who = auth.status === 'signedIn' ? (auth.demo ? 'Demo' : auth.username) : '';
  return (
    <View style={styles.rail}>
      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityRole="button"
        accessibilityLabel={pet?.name ? `${pet.name}'s profile` : 'Profile'}
        style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.plate, hovered && styles.hover, focused && styles.railFocus]}
      >
        {plateLoading ? (
          <>
            <View style={styles.placeholderDisc} />
            <View style={{ flex: 1, gap: 8 }} accessibilityLabel="Loading">
              <View style={[styles.placeholderBar, { width: '60%', height: 14 }]} />
              <View style={[styles.placeholderBar, { width: '80%' }]} />
            </View>
          </>
        ) : (
          <>
            <PetAvatar size={44} ring={colors.rail} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{pet?.name || 'Mocha'}</Text>
              <Text style={styles.plateSub} numberOfLines={2}>{pet?.name ? petSubtitle(pet) : 'Your foster companion'}</Text>
            </View>
          </>
        )}
      </Pressable>

      <View style={styles.nav} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = (descriptors[route.key].options.title ?? route.name) as string;
          const color = focused ? colors.onRail : colors.onRail2;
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
              style={({ pressed, hovered, focused: f }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
                styles.navItem,
                focused ? styles.navItemOn : (hovered || pressed) && styles.hover,
                f && styles.railFocus,
              ]}
            >
              <Feather name={ICONS[route.name] ?? 'circle'} size={18} color={color} />
              <Text style={[styles.navLabel, { color }, focused && styles.navLabelOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {pinned ? (
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel={`Pinned by the rescue: ${pinned.content}`}
          style={({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => [styles.pinned, hovered && styles.pinnedHover, focused && styles.railFocus]}
        >
          <View style={styles.pinnedHead}>
            <View style={styles.pin} />
            <Text style={styles.pinnedLabel}>Pinned by the rescue</Text>
          </View>
          <Text style={styles.pinnedText} numberOfLines={5}>{pinned.content}</Text>
        </Pressable>
      ) : memoriesState.error && !memoriesState.data ? (
        // Never let the rescue's word disappear silently.
        <View style={[styles.pinned, styles.pinnedError]} accessibilityRole="alert">
          <Text style={styles.pinnedLabel}>Couldn’t load the rescue’s note</Text>
          <Pressable
            onPress={memoriesState.retry}
            accessibilityRole="button"
            style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.retry, hovered && { opacity: 0.8 }, focused && styles.railFocus]}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ flex: 1 }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile, memory and settings"
        onPress={() => router.push('/profile')}
        style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.profile, (hovered || pressed) && styles.hover, focused && styles.railFocus]}
      >
        <Feather name="settings" size={16} color={colors.onRail2} />
        <View style={{ flex: 1 }}>
          <Text style={styles.profileLabel}>Profile and memory</Text>
          {who ? <Text style={styles.who} numberOfLines={1}>{who}</Text> : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
    paddingTop: 10,
  },
  item: { flex: 1, alignItems: 'center', gap: 4, borderRadius: 10 },
  label: { fontFamily: fonts.sansMedium, ...type.caption },
  labelOn: { fontFamily: fonts.sansMedium },
  rail: {
    width: layout.sidebar,
    backgroundColor: colors.rail,
    paddingHorizontal: 12,
    paddingTop: space.lg,
    paddingBottom: 14,
  },
  plate: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 14 },
  name: { fontFamily: fonts.voiceBold, ...type.petName, color: colors.onRail },
  plateSub: { fontFamily: fonts.sans, ...type.secondary, color: colors.onRail2, marginTop: 1 },
  nav: { marginTop: space.lg, gap: 2 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, height: 40, borderRadius: 12 },
  // Selected: a flat tint and a heavier label. No pill, no shadow.
  navItemOn: { backgroundColor: colors.railRaised },
  hover: { backgroundColor: colors.hover },
  railFocus: { outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.onRail, outlineOffset: 2 } as object,
  navLabel: { fontFamily: fonts.sansMedium, ...type.nav },
  navLabelOn: { fontFamily: fonts.sansMedium },
  // The rescue's note sits on the rail itself, set off by one hairline rather than a card.
  pinned: { marginTop: space.lg, paddingTop: space.md, paddingHorizontal: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, gap: 6 },
  pinnedHover: { opacity: 0.75 },
  pinnedHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pin: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.onRail2 },
  pinnedError: { gap: 8 },
  retry: { alignSelf: 'flex-start', borderRadius: 6, paddingVertical: 2 },
  retryText: { fontFamily: fonts.sansMedium, ...type.secondary, color: colors.onRail, textDecorationLine: 'underline' },
  placeholderDisc: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.railRaised },
  placeholderBar: { height: 10, borderRadius: 5, backgroundColor: colors.railRaised },
  pinnedLabel: { fontFamily: fonts.sansMedium, ...type.caption, color: colors.onRail2 },
  pinnedText: { fontFamily: fonts.sans, ...type.bodySm, color: colors.onRail },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  profileLabel: { fontFamily: fonts.sansMedium, ...type.nav, color: colors.onRail },
  who: { fontFamily: fonts.sans, ...type.caption, color: colors.onRail2 },
});
