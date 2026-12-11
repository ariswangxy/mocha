import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router, usePathname, type Tabs } from 'expo-router';
import { Calendar, CalendarDays, Check, CircleCheck, MessageCircle, UserRound, type LucideIcon } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Replay } from '@/components/Motion';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { petDays, petTitle, usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { colors, layout, shadow } from '@/theme';
import { AccountControl } from './Account';
import { BrandMark } from './BrandMark';
import { PetAvatar } from './PetCat';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The phone bar's places and their icons: the three places, then Profile, your account. */
const ICONS: Record<string, LucideIcon> = {
  index: MessageCircle,
  calendar: Calendar,
  tasks: CircleCheck,
  settings: UserRound,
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
  // The three places and Profile (your account). Her page is a desktop page; phones open her
  // sheet from the cat's avatar in the header.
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
          className={cn('group min-h-[52px] min-w-0 flex-1 items-center justify-center gap-1 rounded-lg', focusRing)}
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
          <Text className={cn('text-caption font-medium', t.current ? 'text-foreground' : 'text-ink-2')} numberOfLines={1}>{t.label}</Text>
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
 * The sidebar, on the warm-neutral ground, in three parts that never mix: Mocha (the mark and
 * wordmark, always the brand) and the three places; under a hairline, "Your foster cat" with her
 * portrait, name and days together, opening her page; and at the foot, you, opening your
 * account menu. It sits in the app shell, outside every screen, so it never moves when the page
 * changes.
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
      <View className="bg-hairline mx-2 my-4 h-px" />
      <FosterCat current={current === '/pet'} onPress={() => go('/pet')} />
      <View className="flex-1" />
      <AccountControl current={current === '/settings'} onAccount={() => go('/settings')} />
    </View>
  );
}

/**
 * "Your foster cat", a small sentence-case label, over her row: her 32px portrait (the same
 * appearance as the chat's welcome and her page), her name and how long she's been with you. One
 * press opens her page. While her record loads, a placeholder of the same size holds the room.
 */
function FosterCat({ current, onPress }: { current: boolean; onPress: () => void }) {
  // Her name comes from the same record as her page's title (petTitle), so the two always agree.
  const petState = usePetState();
  const pet = petState.data;
  const name = petTitle(petState);
  const days = pet ? petDays(pet) : '';
  return (
    <View className="gap-1" testID="foster-cat">
      <Text className="text-caption text-on-rail-2 px-2 font-medium" role="heading" aria-level={2}>Your foster cat</Text>
      {name === null ? (
        <View className="h-14 flex-row items-center gap-3 px-2" aria-label="Loading">
          <Skeleton className="bg-well size-8 rounded-full" />
          <View className="flex-1 gap-1.5">
            <Skeleton className="bg-well h-3 w-1/2 rounded-full" />
            <Skeleton className="bg-well h-2.5 w-2/3 rounded-full" />
          </View>
        </View>
      ) : (
        <Pressable
          role="link"
          accessibilityLabel={pet?.name?.trim() ? `${name}'s profile${days ? `, ${days}` : ''}` : 'Your foster cat\'s profile'}
          accessibilityState={{ selected: current }}
          aria-current={current ? 'page' : undefined}
          onPress={onPress}
          className={cn('h-14 flex-row items-center gap-3 px-2', current ? cn('bg-surface rounded-lg', navEase, focusRing) : railPressable)}
          style={current ? { boxShadow: shadow.navActive } : undefined}
        >
          <PetAvatar size={32} ring={current ? colors.surface : colors.rail} />
          <View className="min-w-0 flex-1">
            <Text className="text-on-rail text-[15px] font-semibold leading-5" numberOfLines={1}>{name}</Text>
            {days ? <Text className="text-meta text-on-rail-2" numberOfLines={1}>{days}</Text> : null}
          </View>
        </Pressable>
      )}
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
 * A place in the sidebar, 44px: a 20px icon, 12px, then the 16px
 * label (500, or 600 when current). The current one is white with a hairline ring, a piece of
 * the canvas; its icon takes the cocoa.
 */
function NavItem({ label, icon, tab, current, onPress, accessibilityLabel }: {
  label: string;
  tab?: boolean;
  icon?: LucideIcon;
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
      {icon ? <Icon as={icon} size={20} strokeWidth={current ? 2 : 1.75} className={current ? 'text-primary' : 'text-on-rail-2'} /> : null}
      <Text className={cn('flex-1 text-[16px] leading-6', navEase, current ? 'text-on-rail font-semibold' : 'text-on-rail-2 font-medium')} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
