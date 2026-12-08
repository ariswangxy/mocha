import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router, type Tabs } from 'expo-router';
import { Calendar, CircleCheck, MessageCircle, Pin, Settings, type LucideIcon } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/lib/auth';
import { petSubtitle, useMemoriesState, usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { colors, layout } from '@/theme';
import { BrandMark } from './BrandMark';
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
 * A quiet navigation rail, flush to the window's left edge: the wordmark, whose home this is,
 * the three places, the rescue's latest instruction, and the profile at the foot.
 */
function Sidebar(props: TabBarProps) {
  const tabs = useTabs(props);
  return (
    <View className="bg-rail border-border border-r px-3 pb-3 pt-3" style={{ width: layout.sidebar }}>
      <View className="h-10 flex-row items-center gap-2 px-2" accessibilityRole="header">
        <BrandMark size={24} />
        <Text className="text-body font-semibold tracking-tight">Mocha</Text>
      </View>
      <NamePlate />
      <View className="mt-4 gap-px" role="tablist" aria-orientation="vertical">
        {tabs.map(({ key, ...t }) => (
          <NavItem key={key} {...t} />
        ))}
      </View>
      <RescueNote />
      <View className="flex-1" />
      <ProfileLink />
    </View>
  );
}

/** Shared states for anything pressable on the rail: hover and press tints, the cocoa focus outline. */
const railPressable = cn(
  'rounded-md active:bg-well',
  Platform.select({ web: 'hover:bg-hover transition-colors duration-100' }),
  focusRing
);

/** The cat, compact: avatar, name and stage; opens her profile. Holds its shape while she loads. */
function NamePlate() {
  const { data: pet, loading } = usePetState();
  if (loading && !pet) {
    return (
      <View className="mt-2 flex-row items-center gap-2.5 px-2 py-1.5" aria-label="Loading">
        <Skeleton className="bg-well size-7 rounded-full" />
        <View className="flex-1 gap-1.5">
          <Skeleton className="bg-well h-3 w-3/5 rounded-full" />
          <Skeleton className="bg-well h-2.5 w-4/5 rounded-full" />
        </View>
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel={pet?.name ? `${pet.name}'s profile` : 'Profile'}
      className={cn('mt-2 flex-row items-center gap-2.5 px-2 py-1.5', railPressable)}
    >
      <PetAvatar size={28} ring={colors.rail} />
      <View className="min-w-0 flex-1">
        <Text className="text-body-sm font-semibold" numberOfLines={1}>
          {pet?.name || 'Your foster cat'}
        </Text>
        <Text className="text-caption text-on-rail-2" numberOfLines={1}>
          {/* The last part only ("Day 4 together"): the stage lives on the profile. */}
          {pet?.name ? petSubtitle(pet).split(' · ').pop() : 'Add details'}
        </Text>
      </View>
    </Pressable>
  );
}

/** A place in the rail: 32px; the current one sits on a soft warm-grey fill. */
function NavItem({ label, icon, current, onPress }: Omit<ReturnType<typeof useTabs>[number], 'key'>) {
  return (
    <Pressable
      role="tab"
      aria-selected={current}
      accessibilityState={{ selected: current }}
      accessibilityLabel={label}
      onPress={onPress}
      className={cn('h-8 flex-row items-center gap-2.5 px-2', current ? cn('bg-well rounded-md', focusRing) : railPressable)}
    >
      {/* The current place's icon takes the cocoa accent; its label stays near-black. */}
      <Icon as={icon} size={16} strokeWidth={current ? 2 : 1.75} className={current ? 'text-brand' : 'text-on-rail-2'} />
      <Text className={cn('text-nav', current ? 'text-on-rail font-medium' : 'text-on-rail-2')}>{label}</Text>
    </Pressable>
  );
}

/** The rescue's latest instruction, as a small white card on the rail. Never disappears silently. */
function RescueNote() {
  const memories = useMemoriesState();
  const pinned = memories.data?.find((m) => m.category === 'instruction');
  if (pinned) {
    return (
      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityRole="button"
        accessibilityLabel={`Pinned by the rescue: ${pinned.content}`}
        className={cn(
          'bg-surface border-border mt-6 gap-1 rounded-lg border p-3 active:bg-well',
          Platform.select({ web: 'hover:border-ink-2/40 transition-colors duration-100' }),
          focusRing
        )}
      >
        <View className="flex-row items-center gap-1.5">
          <Icon as={Pin} size={12} strokeWidth={2} className="text-brand" />
          <Text className="text-caption text-on-rail-2 font-medium">From the rescue</Text>
        </View>
        <Text className="text-meta" numberOfLines={3}>
          {pinned.content}
        </Text>
      </Pressable>
    );
  }
  if (memories.error && !memories.data) {
    return (
      <View className="mt-6 gap-1 px-2" role="alert">
        <Text className="text-caption text-on-rail-2 font-medium">Couldn’t load the rescue’s note</Text>
        <Button variant="link" size="sm" className="-ml-2.5 self-start px-2.5" onPress={memories.retry}>
          <Text className="text-meta underline">Try again</Text>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Profile, memory and settings"
      onPress={() => router.push('/profile')}
      className={cn('h-9 flex-row items-center gap-2.5 px-2', railPressable)}
    >
      <Icon as={Settings} size={16} strokeWidth={1.75} className="text-on-rail-2" />
      <Text className="text-nav text-on-rail-2 flex-1" numberOfLines={1}>
        Profile
      </Text>
      {who ? (
        <Text className="text-caption text-on-rail-2" numberOfLines={1}>
          {who}
        </Text>
      ) : null}
    </Pressable>
  );
}
