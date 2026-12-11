import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router, usePathname, type Tabs } from 'expo-router';
import { Calendar, CalendarDays, Check, CircleCheck, MessageCircle, Settings, type LucideIcon } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Replay } from '@/components/Motion';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { petTitle, usePetState } from '@/lib/pet';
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

/** Phones: the bottom bar. Desktop: none here; the sidebar is part of the app shell (app/_layout.tsx). */
export function TabBar(props: TabBarProps) {
  return useWide() ? null : <BottomBar {...props} />;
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
  // Whether you've moved since the bar first showed: only then does a pill arriving animate. (A
  // tab's first press rebuilds it, NativeWind upgrading it for its press styles, so the pill can
  // mount already current.)
  const index = props.state.index;
  const [start] = useState(index);
  const [moved, setMoved] = useState(false);
  if (!moved && index !== start) setMoved(true);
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
          {/* One class list in both states (the pill shows the current place), so the view is never
              swapped for a new one when the place changes and the pill can animate. */}
          <View className="group-active:bg-pressed h-8 w-14 items-center justify-center rounded-full">
            {/* The current place's pill grows out from its icon when you arrive (always drawn, hidden
                elsewhere, so it can play on the change rather than on first render). */}
            <View pointerEvents="none" style={[pill, { opacity: t.current ? 1 : 0 }]}>
              <Replay on={t.current} initial={t.current && moved} from={{ opacity: 0, scaleX: 0.6 }} style={pillFill} />
            </View>
            {/* In its own view so it draws over the pill on the web too (a positioned box paints last). */}
            <View>
              <Icon as={t.icon} size={20} strokeWidth={t.current ? 2 : 1.75} className={t.current ? 'text-foreground' : 'text-ink-2'} />
            </View>
          </View>
          <Text className={cn('text-caption font-medium', t.current ? 'text-foreground' : 'text-ink-2')}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const pill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const pillFill = { flex: 1, borderRadius: 999, backgroundColor: colors.accentSoft } as const;

// ---------------------------------------------------------------------------------------------
// Desktop

/** The sidebar's places and where each lives. */
const PLACES = [
  { name: 'index', label: 'Chat', href: '/' },
  { name: 'calendar', label: 'Calendar', href: '/calendar' },
  { name: 'tasks', label: 'Tasks', href: '/tasks' },
] as const;
type Href = (typeof PLACES)[number]['href'] | '/pet' | '/settings';

/**
 * The sidebar, on the warm-neutral ground, and nothing more than it needs: the wordmark, the
 * three places, the cat's own page (her portrait as its icon, her name as its label), and
 * Settings at the foot. No group labels, counts or notes; those live on the pages themselves.
 * It sits in the app shell, outside every screen, so it never moves when the page changes.
 */
export function Sidebar() {
  const pathname = usePathname();
  // An editor opened from a page keeps that page lit.
  const onPage = PLACES.some((p) => p.href === pathname) || pathname === '/pet' || pathname === '/settings';
  const [last, setLast] = useState<string>(onPage ? pathname : '/');
  if (onPage && last !== pathname) setLast(pathname);
  const current = onPage ? pathname : last;
  // Going somewhere from an open editor closes it first, rather than stacking a second set of
  // tabs on top of it. Instant: a page-wide cross-fade showed both pages at once.
  const go = (href: Href) => {
    if (pathname === href) return;
    if (router.canDismiss()) router.dismissAll();
    router.navigate(href);
  };
  // Her name comes from the same record as her page's title (petTitle), so the two always agree.
  const petState = usePetState();
  const pet = petState.data;
  const petLabel = petTitle(petState);
  return (
    <View className="bg-rail px-3 pb-3 pt-4" style={{ width: layout.sidebar, flexShrink: 0 }} testID="rail">
      <View className="h-8 flex-row items-center gap-2 px-2" accessibilityRole="header">
        <BrandMark size={32} />
        <Text className="text-[20px] font-semibold leading-7">Mocha</Text>
      </View>
      <View className="mt-5 gap-px" role="tablist" aria-orientation="vertical">
        {PLACES.map((p) => (
          <NavItem key={p.name} label={p.label} tab icon={SIDEBAR_ICONS[p.name]} current={current === p.href} onPress={() => go(p.href)} />
        ))}
      </View>
      <View className="gap-px">
        {petLabel === null ? (
          <View className="h-11 flex-row items-center gap-3 px-2" aria-label="Loading">
            <Skeleton className="bg-well size-5 rounded-full" />
            <Skeleton className="bg-well h-3 w-2/5 rounded-full" />
          </View>
        ) : (
          <NavItem
            label={petLabel}
            accessibilityLabel={pet?.name?.trim() ? `${petLabel}'s profile` : 'Profile'}
            avatar
            current={current === '/pet'}
            onPress={() => go('/pet')}
          />
        )}
      </View>
      <View className="flex-1" />
      <NavItem label="Settings" accessibilityLabel="Settings and account" icon={Settings} current={current === '/settings'} onPress={() => go('/settings')} />
    </View>
  );
}

/** The sidebar's icons, a touch more descriptive than the phone bar's. */
const SIDEBAR_ICONS: Record<string, LucideIcon> = { index: MessageCircle, calendar: CalendarDays, tasks: Check };

/**
 * The current place's white and its ring ease in and out over the same 150ms, so moving between
 * places reads as the highlight passing from one to the other.
 */
const navEase = Platform.select({ web: 'transition-[background-color,box-shadow,color] duration-150 ease-out' });

/** Shared states for anything pressable on the sidebar: hover and press tints, the cocoa focus outline. */
const railPressable = cn('rounded-lg active:bg-rail-raised', Platform.select({ web: 'hover:bg-rail-raised' }), navEase, focusRing);

/**
 * A place in the sidebar, 44px: a 20px icon (or the cat's 20px portrait), 12px, then the 16px
 * label (500, or 600 when current). The current one is white with a hairline ring, a piece of
 * the canvas; its icon takes the cocoa.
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
      className={cn('h-11 flex-row items-center gap-3 px-2', current ? cn('bg-surface rounded-lg', navEase, focusRing) : railPressable)}
      style={current ? { boxShadow: shadow.navActive } : undefined}
    >
      {avatar ? (
        <PetAvatar size={20} ring={colors.rail} />
      ) : icon ? (
        <Icon as={icon} size={20} strokeWidth={current ? 2 : 1.75} className={current ? 'text-primary' : 'text-on-rail-2'} />
      ) : null}
      <Text className={cn('flex-1 text-[16px] leading-6', navEase, current ? 'text-on-rail font-semibold' : 'text-on-rail-2 font-medium')} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
