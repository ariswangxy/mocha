import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router, type Tabs } from 'expo-router';
import { Calendar, CircleCheck, MessageCircle, Settings, type LucideIcon } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/lib/auth';
import { petSubtitle, useMemoriesState, usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { colors, layout, shadow } from '@/theme';
import { PetAvatar } from './PetAvatar';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** One icon per place, the same on the sidebar and the phone bar. */
const ICONS: Record<string, LucideIcon> = {
  index: MessageCircle,
  calendar: Calendar,
  tasks: CircleCheck,
};

/** Desktop: an inset sidebar. Phones: a bottom bar. Same routes, same icons, same tab events. */
export function TabBar(props: TabBarProps) {
  return useWide() ? <Sidebar {...props} /> : <BottomBar {...props} />;
}

/** The tab routes with what every bar needs: the label, whether it's current, and a press that respects `tabPress`. */
function useTabs({ state, descriptors, emitter, navigateToTab }: TabBarProps, onChange?: () => void) {
  return state.routes.map((route, index) => {
    const current = state.index === index;
    return {
      key: route.key,
      label: (descriptors[route.key].options.title ?? route.name) as string,
      icon: ICONS[route.name] ?? MessageCircle,
      current,
      onPress: () => {
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!current && !event.defaultPrevented) {
          onChange?.();
          navigateToTab(route.key);
        }
      },
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Phones

/** Android lifts the bar above the keyboard; hide it while typing so the composer keeps the room. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * A cream bar under a hairline. The current place sits in a soft accent pill behind its icon, so
 * it reads at a glance without colour alone; labels stay visible. Each item is the full bar
 * height and a third of its width, well past 44px.
 */
function BottomBar(props: TabBarProps) {
  const insets = useSafeAreaInsets();
  const tabs = useTabs(props, () => Haptics.selectionAsync());
  if (useKeyboardOpen()) return null;
  return (
    <View
      className="bg-background border-hairline flex-row border-t px-2 pt-1.5"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
      role="tablist"
    >
      {tabs.map((t) => (
        <Pressable
          key={t.key}
          role="tab"
          aria-selected={t.current}
          accessibilityState={{ selected: t.current }}
          accessibilityLabel={t.label}
          onPress={t.onPress}
          className={cn('group min-h-[52px] flex-1 items-center justify-center gap-1 rounded-lg', focusRing)}
        >
          <View
            className={cn(
              'h-8 w-14 items-center justify-center rounded-full',
              t.current ? 'bg-secondary' : 'group-active:bg-pressed',
              Platform.select({ web: 'transition-colors duration-150' })
            )}
          >
            <Icon as={t.icon} size={20} strokeWidth={t.current ? 2 : 1.75} className={t.current ? 'text-foreground' : 'text-ink-2'} />
          </View>
          <Text className={cn('text-caption font-medium', t.current ? 'text-foreground' : 'text-ink-2')}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Desktop

/**
 * An oatmeal panel inset from the window's edges, with rounded corners and a hairline: whose
 * home this is (a compact name plate), the three places, the rescue's latest instruction, and
 * the profile and memory at the foot.
 */
function Sidebar(props: TabBarProps) {
  const tabs = useTabs(props);
  return (
    <View className="bg-background" style={{ width: layout.sidebar, padding: layout.sidebarInset }}>
      <View className="bg-rail border-hairline flex-1 rounded-xl border px-3 pb-3 pt-4">
        <NamePlate />
        <View className="mt-5 gap-0.5" role="tablist" aria-orientation="vertical">
          {tabs.map(({ key, ...t }) => (
            <NavItem key={key} {...t} />
          ))}
        </View>
        <RescueNote />
        <View className="flex-1" />
        <ProfileLink />
      </View>
    </View>
  );
}

/** Shared states for anything pressable on the panel: hover and press tints, the cocoa focus outline. */
const panelPressable = cn(
  'rounded-lg active:bg-pressed',
  Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
  focusRing
);

/** The cat's avatar and name, compact; opens her profile. Holds its shape while she loads, so "Mocha" never flashes first. */
function NamePlate() {
  const { data: pet, loading } = usePetState();
  if (loading && !pet) {
    return (
      <View className="flex-row items-center gap-3 p-2" aria-label="Loading">
        <Skeleton className="bg-rail-raised size-9 rounded-full" />
        <View className="flex-1 gap-1.5">
          <Skeleton className="bg-rail-raised h-3.5 w-3/5 rounded-full" />
          <Skeleton className="bg-rail-raised h-2.5 w-4/5 rounded-full" />
        </View>
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel={pet?.name ? `${pet.name}'s profile` : 'Profile'}
      className={cn('flex-row items-center gap-3 p-2', panelPressable)}
    >
      <PetAvatar size={36} ring={colors.rail} />
      <View className="min-w-0 flex-1">
        <Text className="font-voice-semibold text-section text-on-rail" numberOfLines={1}>
          {pet?.name || 'Mocha'}
        </Text>
        <Text className="text-caption text-on-rail-2" numberOfLines={2}>
          {pet?.name ? petSubtitle(pet) : 'Your foster companion'}
        </Text>
      </View>
    </Pressable>
  );
}

/** A place in the sidebar. The current one is paper lifted a hair off the panel; the rest are ink on oatmeal. */
function NavItem({ label, icon, current, onPress }: Omit<ReturnType<typeof useTabs>[number], 'key'>) {
  return (
    <Pressable
      role="tab"
      aria-selected={current}
      accessibilityState={{ selected: current }}
      accessibilityLabel={label}
      onPress={onPress}
      className={cn('h-10 flex-row items-center gap-3 px-3', current ? cn('bg-card rounded-lg', focusRing) : panelPressable)}
      style={current ? { boxShadow: shadow.navItem } : undefined}
    >
      <Icon as={icon} size={18} strokeWidth={current ? 2 : 1.75} className={current ? 'text-on-rail' : 'text-on-rail-2'} />
      <Text className={cn('text-nav font-medium', current ? 'text-on-rail' : 'text-on-rail-2')}>{label}</Text>
    </Pressable>
  );
}

/** The rescue's latest instruction, on the panel under a hairline. Never lets it disappear silently. */
function RescueNote() {
  const memories = useMemoriesState();
  const pinned = memories.data?.find((m) => m.category === 'instruction');
  if (pinned) {
    return (
      <View className="border-hairline mt-5 border-t pt-3">
      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityRole="button"
        accessibilityLabel={`Pinned by the rescue: ${pinned.content}`}
        className={cn('gap-1.5 px-3 py-2', panelPressable)}
      >
        <View className="flex-row items-center gap-2">
          <View className="bg-on-rail size-1.5 rounded-full" />
          <Text className="text-caption text-on-rail-2 font-medium">Pinned by the rescue</Text>
        </View>
        <Text className="text-body-sm text-on-rail" numberOfLines={5}>
          {pinned.content}
        </Text>
      </Pressable>
      </View>
    );
  }
  if (memories.error && !memories.data) {
    return (
      <View className="border-hairline mt-5 gap-1 border-t px-3 pt-4" role="alert">
        <Text className="text-caption text-on-rail-2 font-medium">Couldn’t load the rescue’s note</Text>
        <Button variant="link" size="sm" className="-ml-3 self-start px-3" onPress={memories.retry}>
          <Text className="text-secondary underline">Try again</Text>
        </Button>
      </View>
    );
  }
  return null;
}

/** Profile, memory and settings, with who is signed in. */
function ProfileLink() {
  const { state: auth } = useAuth();
  const who = auth.status === 'signedIn' ? (auth.demo ? 'Demo' : auth.username) : '';
  return (
    <View className="border-hairline border-t pt-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile, memory and settings"
        onPress={() => router.push('/profile')}
        className={cn('min-h-11 flex-row items-center gap-3 px-3 py-2', panelPressable)}
      >
        <Icon as={Settings} size={18} strokeWidth={1.75} className="text-on-rail-2" />
        <View className="min-w-0 flex-1">
          <Text className="text-nav text-on-rail font-medium">Profile and memory</Text>
          {who ? (
            <Text className="text-caption text-on-rail-2" numberOfLines={1}>
              {who}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}
