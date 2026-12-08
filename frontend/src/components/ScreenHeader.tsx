import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { usePet } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { layout, motion } from '@/theme';
import { useReduceMotion } from './MochaCat';
import { PetAvatar } from './PetAvatar';

type ScreenHeaderProps = {
  title: string;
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
  /**
   * Desktop, tool pages (Chat): a borderless toolbar at the header's height. The content scrolls
   * under it and fades out, so the canvas reads as one surface rather than a bar over a page.
   */
  toolbar?: boolean;
  /**
   * Desktop: the page's column width (`layout.thread`, `layout.frame`). The title sits at that
   * column's left edge, 22px, with no rule below and no caption. Phones ignore it.
   */
  frame?: number;
};

/**
 * The one header for every screen. Titles share the page inset (`space.lg`) so they line up with
 * the content below, and are marked as headings for screen readers.
 */
export function ScreenHeader({ title, subtitle, leading, trailing, variant = 'page', toolbar, frame }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const wide = useWide();

  if (variant === 'sheet') {
    return (
      <View className="border-border min-h-14 flex-row items-center border-b px-6">
        <View className="min-w-20 items-start">{leading}</View>
        <Text role="heading" aria-level={1} className="text-body flex-1 text-center font-semibold" numberOfLines={1}>
          {title}
        </Text>
        <View className="min-w-20 items-end">{trailing}</View>
      </View>
    );
  }

  const end = trailing === undefined ? (wide ? null : <ProfileButton />) : trailing;
  if (frame && wide) {
    return (
      <PageFrame width={frame} className="min-h-[68px] flex-row items-end gap-3 pb-3 pt-10">
        <Text role="heading" aria-level={1} className="text-title flex-1 font-semibold" numberOfLines={1}>{title}</Text>
        {/* Actions sit on the title's line without making it taller: every title lands at the same height. */}
        {end ? <View className="h-7 flex-row items-center">{end}</View> : null}
      </PageFrame>
    );
  }
  // One bar for every page, the full width of the workspace: the title, a quiet caption beside it
  // (it wraps under the title when there isn't room), an action at the end, a border below.
  return (
    <View className={cn('bg-background', !(toolbar && wide) && 'border-border border-b')} style={{ paddingTop: wide ? 0 : insets.top }}>
      <View className="min-h-14 flex-row items-center gap-4 px-6 py-2">
        <View className="min-w-0 flex-1 flex-row flex-wrap items-baseline gap-x-3">
          <Text role="heading" aria-level={1} className="text-heading font-semibold" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? <Caption text={subtitle} /> : null}
        </View>
        {end}
      </View>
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

/** Phones: the cat's avatar in the header's corner opens her profile. 44px to touch. */
function ProfileButton() {
  const pet = usePet();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={pet?.name ? `${pet.name}'s profile, memory and settings` : 'Profile, memory and settings'}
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
 * A screen's column in the desktop workspace: centred, at most `width` wide (reading width by
 * default, wider for the calendar). On phones it is simply the full width.
 */
export function PageColumn({ width = layout.content, className, children }: { width?: number; className?: string; children: ReactNode }) {
  const wide = useWide();
  return (
    <View className={cn('w-full self-center', className)} style={wide ? { maxWidth: width } : undefined}>
      {children}
    </View>
  );
}

/**
 * Desktop: a page's column, centred on the canvas, `width` wide plus `pageInset` either side, so
 * a title and the content under it share one left edge.
 */
export function PageFrame({ width = layout.frame, className, children }: { width?: number; className?: string; children: ReactNode }) {
  return (
    <View className={cn('w-full self-center', className)} style={{ maxWidth: width + layout.pageInset * 2, paddingHorizontal: layout.pageInset }}>
      {children}
    </View>
  );
}
