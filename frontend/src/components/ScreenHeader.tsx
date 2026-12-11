import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { usePet } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { layout, motion } from '@/theme';
import { useReduceMotion } from '@/lib/reduceMotion';
import { PetAvatar } from './PetCat';

type ScreenHeaderProps = {
  /** null: the title isn't known yet (her name, loading). A placeholder holds its place and size. */
  title: string | null;
  /** One quiet line under a page title (a count, the year). Pages only. */
  subtitle?: string;
  /** Sheets: the action on the left, usually Cancel or Close. */
  leading?: ReactNode;
  /**
   * The action on the right. On a phone, a page defaults to the cat's avatar, which opens her
   * profile (on desktop the profile lives in the rail); pass `null` for none.
   */
  trailing?: ReactNode;
  /** `page`: a tab's title, large and left aligned. `sheet`: a modal's title, small and centred between its actions. */
  variant?: 'page' | 'sheet';
};

/**
 * The one header for every screen. Phones: a bar, or a sheet's Cancel · Title · Save. Desktop:
 * every page and sheet gets the same title row (see DesktopHeader), so titles never move.
 * Titles are marked as headings for screen readers.
 */
export function ScreenHeader({ title, subtitle, leading, trailing, variant = 'page' }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const wide = useWide();

  if (wide) {
    // A sheet's way out and its action join the title's row, the way out first.
    const end =
      variant === 'sheet' ? (
        leading || trailing ? (
          <>
            {leading}
            {trailing}
          </>
        ) : null
      ) : (
        trailing
      );
    return <DesktopHeader title={title} actions={end} />;
  }

  if (variant === 'sheet') {
    return (
      <View className="border-border min-h-14 flex-row items-center border-b px-6">
        <View className="min-w-20 items-start">{leading}</View>
        <Title box="flex-1" className="text-body text-center font-semibold" title={title} />
        <View className="min-w-20 items-end">{trailing}</View>
      </View>
    );
  }

  const end = trailing === undefined ? <ProfileButton /> : trailing;
  // Phones: one bar for every page: the title, a quiet caption beside it (it wraps under the title
  // when there isn't room), an action at the end, a border below.
  return (
    <View className="bg-background border-border border-b" style={{ paddingTop: insets.top }}>
      <View className="min-h-14 flex-row items-center gap-4 px-6 py-2">
        <View className="min-w-0 flex-1 flex-row flex-wrap items-baseline gap-x-3">
          <Title className="text-heading font-semibold" title={title} />
          {subtitle ? <Caption text={subtitle} /> : null}
        </View>
        {end}
      </View>
    </View>
  );
}

/**
 * A screen's title, a level-1 heading. While it isn't known (`null`) it keeps its line, in the same
 * type so the height can't change, and a quiet bar sits on it; the real words replace the bar in
 * one frame, with nothing else moving. Screen readers hear "Loading".
 */
function Title({ title, className, box }: { title: string | null; className: string; box?: string }) {
  // No title (a sheet whose content names itself): the space, without an empty heading.
  if (title === '') return <View className={box} />;
  if (title !== null)
    return (
      <Text role="heading" aria-level={1} className={cn(box, className)} numberOfLines={1}>
        {title}
      </Text>
    );
  return (
    <View className={box}>
      <Text role="heading" aria-level={1} aria-label="Loading" className={className} numberOfLines={1}>
        {'\u00a0'}
      </Text>
      <Skeleton pointerEvents="none" className="absolute left-0 w-32 rounded-full" style={{ top: '30%', height: '40%' }} />
    </View>
  );
}

/**
 * The page's quiet caption. When it changes ("4 memories" to "5", "3 open" to "2") the new value
 * rises into place, so the count reads as having moved. Reduced motion: a plain fade.
 */
function Caption({ text }: { text: string }) {
  const [v] = useState(() => new Animated.Value(1));
  const reduce = useReduceMotion();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: reduce ? 160 : 360, easing: Easing.bezier(...motion.outQuint), useNativeDriver: Platform.OS !== 'web' });
    a.start();
    return () => a.stop();
  }, [text, v, reduce]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 5, 0] }) }] }}>
      <Text className="text-meta text-ink-2">{text}</Text>
    </Animated.View>
  );
}

/**
 * A text action in a header ("Cancel", "Save", "Edit"). `quiet` is for the way out, in `ink-2`;
 * the default is the screen's main action, in cocoa. 44px to touch; the label stays on the inset.
 */
export function HeaderAction({ label, onPress, disabled, quiet }: { label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <Button variant="ghost" size="sm" className={cn('-mx-3 px-3', Platform.select({ web: 'md:-mx-2.5 md:px-2.5' }))} onPress={onPress} disabled={disabled}>
      <Text className={quiet ? 'text-muted-foreground' : undefined}>{label}</Text>
    </Button>
  );
}

/** Header for modal sheets: Cancel · Title · Save. `onCancel` replaces the default, which closes the sheet. */
export function SheetHeader({ title, onSave, saveLabel = 'Save', canSave = true, cancelLabel = 'Cancel', onCancel }: {
  title: string;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
}) {
  return (
    <ScreenHeader
      variant="sheet"
      title={title}
      leading={<HeaderAction quiet label={cancelLabel} onPress={onCancel ?? (() => router.back())} />}
      trailing={onSave ? <HeaderAction label={saveLabel} onPress={onSave} disabled={!canSave} /> : null}
    />
  );
}

/**
 * Desktop: the page header, the same on every page and apart from the page's body: the full width
 * of the main panel, the title (24/32) `layout.gutter` in from the panel's left edge and
 * `layout.top` below its top edge; actions (Edit, Cancel and Save, the month's controls) at the
 * right of the same row, centred on the title's line without making it taller. The body starts
 * one section gap below. No caption and no rule.
 */
function DesktopHeader({ title, actions }: { title: string | null; actions?: ReactNode }) {
  return (
    <View
      style={[pageBand.fixed, { paddingHorizontal: layout.gutter, paddingTop: layout.top, paddingBottom: layout.section }]}
      className="flex-row items-start gap-4"
      testID="page-header"
    >
      <Title box="min-w-0 flex-1" className="text-title font-semibold" title={title} />
      {actions ? <View className="h-8 flex-row items-center gap-5">{actions}</View> : null}
    </View>
  );
}

/** Phones: the cat's avatar in the header's corner opens her profile, and only that (your account is the Profile tab). 44px to touch. */
function ProfileButton() {
  const pet = usePet();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={pet?.name ? `${pet.name}'s profile` : 'Your foster cat\'s profile'}
      onPress={() => {
        Haptics.selectionAsync();
        router.push('/profile');
      }}
      className={cn('-mr-[3px] size-11 items-center justify-center rounded-full active:opacity-70', focusRing)}
    >
      <PetAvatar size={32} />
    </Pressable>
  );
}

/**
 * How a page's body sits in the main panel, under the header. Each page picks the one it needs:
 * - `full`: the whole width, `layout.gutter` in from each side (Calendar, Tasks).
 * - `reading`: from the same left edge, at most a readable `layout.readable` wide (her page,
 *   Settings, the editors).
 * - `centred`: a column at most `layout.page` wide, centred in the panel (the conversation).
 */
export type PageFit = 'full' | 'reading' | 'centred';

/** The body's geometry on desktop. `inset`: for blocks that keep the phone's 24px inset of their own. */
export function pageBody(fit: PageFit, inset?: boolean): ViewStyle {
  const pad = inset ? layout.gutter - layout.inset : layout.gutter;
  const base: ViewStyle = { width: '100%', paddingHorizontal: pad };
  if (fit === 'full') return base;
  if (fit === 'reading') return { ...base, maxWidth: layout.readable + layout.gutter * 2, alignSelf: 'flex-start' };
  return { ...base, maxWidth: layout.page, alignSelf: 'center' };
}

/** Desktop: a page's body, for blocks without an inset of their own. Phones: simply the full width. */
export function PageFrame({ fit, className, style, children }: { fit: PageFit; className?: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const wide = useWide();
  return (
    <View className={cn('w-full self-center', className)} style={[wide && pageBody(fit), style]} testID="page-body">
      {children}
    </View>
  );
}

/**
 * The same, for blocks that keep the phone's 24px inset of their own (`mx-6`, rows and messages):
 * it pads by the difference, so their edges land on the header's edges.
 */
export function PageColumn({ fit, className, children }: { fit: PageFit; className?: string; children: ReactNode }) {
  const wide = useWide();
  return (
    <View className={cn('w-full self-center', className)} style={wide ? pageBody(fit, true) : undefined} testID="page-body">
      {children}
    </View>
  );
}

/**
 * Where a scrollbar takes room (Windows, or "always show scrollbars"), every band of the page
 * reserves the same gutter on both sides whether or not it scrolls, so the header, a scrolling
 * body and the composer keep one centre and one width. `scroll` is for scroll views spanning the
 * panel; `fixed` for the bands that don't scroll (the gutter only applies to a box that clips).
 */
const gutter = Platform.OS === 'web' ? ({ scrollbarGutter: 'stable both-edges' } as ViewStyle) : {};
export const pageBand = { scroll: gutter, fixed: { ...gutter, overflow: 'hidden' } as ViewStyle };
