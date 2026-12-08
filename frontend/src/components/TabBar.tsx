import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router, type Tabs } from 'expo-router';
import { Calendar, CalendarDays, Check, CircleCheck, MessageCircle, Settings, type LucideIcon } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { colors, layout, shadow } from '@/theme';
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
      name: route.name,
      label: (descriptors[route.key].options.title ?? route.name) as string,
      icon: ICONS[route.name] ?? MessageCircle,
      current,
      onPress: () => {
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!current && !event.defaultPrevented) {
          onChange?.();
          // Instant: a page-wide cross-fade showed both pages at once, so the switch is a clean cut.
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
  // The three places; her page and Settings are desktop pages (phones open the profile sheet).
  const tabs = useTabs(props, () => Haptics.selectionAsync()).filter((t) => t.name in ICONS);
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
 * The sidebar, on the warm-neutral ground, and nothing more than it needs: the wordmark, the
 * three places, the cat's own page (her portrait as its icon, her name as its label), and
 * Settings at the foot. No group labels, counts or notes; those live on the pages themselves.
 */
function Sidebar(props: TabBarProps) {
  const all = useTabs(props);
  const tabs = all.filter((t) => t.name in ICONS);
  const petTab = all.find((t) => t.name === 'pet');
  const settingsTab = all.find((t) => t.name === 'settings');
  const { data: pet, loading } = usePetState();
  return (
    <View className="bg-rail px-3 pb-3 pt-4" style={{ width: layout.sidebar }}>
      <View className="h-7 flex-row items-center gap-2 px-2" accessibilityRole="header">
        <BrandMark size={20} />
        <Text className="text-body-sm font-semibold">Mocha</Text>
      </View>
      <View className="mt-5 gap-px" role="tablist" aria-orientation="vertical">
        {tabs.map(({ key, name, ...t }) => (
          <NavItem key={key} {...t} tab icon={SIDEBAR_ICONS[name] ?? t.icon} />
        ))}
      </View>
      <View className="gap-px">
        {loading && !pet ? (
          <View className="h-8 flex-row items-center gap-2.5 px-2" aria-label="Loading">
            <Skeleton className="bg-well size-[18px] rounded-full" />
            <Skeleton className="bg-well h-3 w-2/5 rounded-full" />
          </View>
        ) : (
          <NavItem
            label={pet?.name?.trim() || 'Your foster cat'}
            accessibilityLabel={pet?.name ? `${pet.name}'s profile` : 'Profile'}
            avatar
            current={petTab?.current}
            onPress={petTab?.onPress ?? (() => router.push('/profile'))}
          />
        )}
      </View>
      <View className="flex-1" />
      <NavItem label="Settings" accessibilityLabel="Settings and account" icon={Settings} current={settingsTab?.current} onPress={settingsTab?.onPress ?? (() => router.push('/profile'))} />
    </View>
  );
}

/** The sidebar's icons, a touch more descriptive than the phone bar's. */
const SIDEBAR_ICONS: Record<string, LucideIcon> = { index: MessageCircle, calendar: CalendarDays, tasks: Check };

/** Shared states for anything pressable on the sidebar: hover and press tints, the cocoa focus outline. */
const railPressable = cn(
  'rounded-lg active:bg-rail-raised',
  Platform.select({ web: 'hover:bg-rail-raised transition-colors duration-100' }),
  focusRing
);

/**
 * A place in the sidebar, 32px: a 16px icon (or the cat's 18px portrait) and the label. The
 * current one is white with a hairline ring, a piece of the canvas; its icon takes the cocoa.
 */
function NavItem({ label, icon, avatar, tab, current, onPress, accessibilityLabel }: {
  label: string;
  tab?: boolean;
  icon?: LucideIcon;
  avatar?: boolean;
  current?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      role={tab ? 'tab' : 'button'}
      aria-selected={tab ? !!current : undefined}
      accessibilityState={{ selected: !!current }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      className={cn('h-8 flex-row items-center gap-2.5 px-2', current ? cn('bg-surface rounded-lg', focusRing) : railPressable)}
      style={current ? { boxShadow: shadow.navActive } : undefined}
    >
      {avatar ? (
        <PetAvatar size={18} ring={colors.rail} />
      ) : icon ? (
        <Icon as={icon} size={16} strokeWidth={current ? 2 : 1.75} className={current ? 'text-primary' : 'text-on-rail-2'} />
      ) : null}
      <Text className={cn('text-nav flex-1', current ? 'text-on-rail font-medium' : 'text-on-rail-2')} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
