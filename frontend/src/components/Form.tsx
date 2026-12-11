import type { ReactNode } from 'react';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text as RNText, TextInput, type TextInputProps, useWindowDimensions, View } from 'react-native';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWide } from '@/lib/useWide';
import { cn, focusRing as focusRingClass } from '@/lib/utils';
import { colors, fonts, shadow, type } from '@/theme';

/**
 * Form parts for the editors and the profile: a titled group of rows between hairlines, labelled
 * rows, chips, a switch and quiet text actions. Built on NativeWind and the registry; see the
 * Forms section of DESIGN.md.
 */

/** A titled group of rows, set straight on the page between hairlines: no box. */
export function Section({ title, children, plain, className, large }: { title?: string; children: ReactNode; plain?: boolean; className?: string; large?: boolean }) {
  // Sections sit a section gap (32px) apart; desktop puts 16px between a heading and its content.
  const wide = useWide();
  return (
    <View className={cn('mx-6 mt-8', className)}>
      {title ? (
        <Text role="heading" aria-level={2} className={cn(large ? 'text-heading' : 'text-section', 'font-semibold', wide || large ? 'mb-4' : 'mb-2')}>
          {title}
        </Text>
      ) : null}
      <View className={plain ? undefined : 'border-hairline border-y'}>{children}</View>
    </View>
  );
}

/**
 * A labelled form row, at least 48px: an `ink-2` label on the left and the value on the right.
 * `stacked` puts the label above a full-width value, for text that must be read whole.
 */
export function Row({ label, children, last, stacked }: { label: string; children: ReactNode; last?: boolean; stacked?: boolean }) {
  return (
    <View
      className={cn(
        'min-h-12',
        stacked ? 'gap-1.5 py-3' : 'flex-row items-center gap-4 py-1.5',
        !last && 'border-hairline border-b'
      )}
    >
      <Text className={cn('text-body-sm text-ink-2', !stacked && 'w-[104px]')}>{label}</Text>
      <View className={stacked ? 'items-stretch' : 'flex-1 items-end'}>{children}</View>
    </View>
  );
}

/** An inline value in an editor row: no box, right-aligned body text (`multiline` reads left). */
export function Input({ className, style, ...props }: TextInputProps & { className?: string }) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      {...props}
      className={cn(
        'text-foreground font-sans text-body min-w-[120px] py-1.5',
        props.multiline ? 'text-left' : 'text-right',
        Platform.select({ web: 'outline-none' }),
        className
      )}
      style={style}
    />
  );
}

/** A multiline input that is exactly as tall as its text (the web's textarea otherwise reserves two lines). */
export function GrowingInput({ minHeight = 24, style, ...props }: TextInputProps & { minHeight?: number; className?: string }) {
  const [height, setHeight] = useState<number | null>(null);
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      {...props}
      multiline
      {...(Platform.OS === 'web' ? { rows: 1 } : null)}
      onContentSizeChange={(e) => setHeight(e.nativeEvent.contentSize.height)}
      style={[style, { height: Math.max(minHeight, height ?? minHeight) }]}
    />
  );
}

/** An on/off switch in cocoa. (The registry has no switch installed; this is the platform's.) */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <Switch
      value={value}
      onValueChange={(v) => {
        Haptics.selectionAsync();
        onChange(v);
      }}
      accessibilityLabel={label}
      trackColor={{ true: colors.accent, false: colors.border }}
      thumbColor={colors.surface}
      ios_backgroundColor={colors.border}
      {...({ activeThumbColor: colors.surface } as object)}
    />
  );
}

/**
 * Pill chips for picking one option, exposed as radios. At rest a quiet ring; chosen is
 * `accent-soft` with a firmer cocoa ring and medium weight. 34px drawn, 44px to touch.
 */
export function Chips<T extends string | number | null>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap justify-end gap-1.5 py-1" role="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            hitSlop={{ top: 5, bottom: 5 }}
            className={cn(
              'h-[34px] items-center justify-center rounded-full border px-3.5',
              on ? 'bg-secondary border-ink' : 'border-border active:bg-pressed',
              Platform.select({ web: cn(!on && 'hover:bg-hover', 'transition-colors duration-150') }),
              focusRingClass
            )}
          >
            <Text className={cn('text-button', on && 'font-medium')}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** An editor's title: a large Hanken 600 field at the page inset, no box, labelled for screen readers. */
export function TitleField({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      accessibilityLabel={label}
      {...props}
      className={cn('text-foreground text-heading mx-6 py-2 font-semibold', Platform.select({ web: 'outline-none' }))}
    />
  );
}

/** Below this window width a choice is a Select: chips would wrap into ragged rows beside the label. */
const CHIPS_MIN_WIDTH = 600;

/**
 * One choice from a short list: chips where there's room to see them all at once, the registry
 * Select on phones and narrow windows. The same radios either way, the same values.
 */
export function Choice<T extends string | number | null>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  /** What is being chosen, for screen readers ("Type", "Repeat", "Remind"). */
  label: string;
}) {
  const { width } = useWindowDimensions();
  if (width >= CHIPS_MIN_WIDTH) return <Chips options={options} value={value} onChange={onChange} />;
  // Select values are strings; the option's index stands in for numbers and null.
  const index = options.findIndex((o) => o.value === value);
  const current = index >= 0 ? { value: String(index), label: options[index].label } : undefined;
  return (
    <Select
      value={current}
      onValueChange={(o) => {
        if (!o) return;
        Haptics.selectionAsync();
        onChange(options[Number(o.value)].value);
      }}
    >
      <SelectTrigger className="min-w-[160px]" accessibilityLabel={`${label}: ${current?.label ?? 'not set'}`}>
        <SelectValue placeholder="Choose" />
      </SelectTrigger>
      <SelectContent className="w-[200px]" align="end">
        {options.map((o, i) => (
          <SelectItem key={String(o.value)} value={String(i)} label={o.label}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export { DateTimeField } from './DateTimeField';

/**
 * A quiet text action, 44px to touch: `default` cocoa, `quiet` ink-2 (ways out such as Cancel or
 * Sign out), `danger` brick (destructive, and it still asks first).
 */
export function TextButton({ label, onPress, tone = 'default', disabled, className }: {
  label: string;
  onPress: () => void;
  tone?: 'default' | 'quiet' | 'danger';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Button variant="ghost" size="sm" className={cn('-mx-3 px-3', Platform.select({ web: 'md:-mx-2.5 md:px-2.5' }), className)} onPress={onPress} disabled={disabled}>
      <Text className={cn(tone === 'quiet' && 'text-ink-2', tone === 'danger' && 'text-destructive')}>{label}</Text>
    </Button>
  );
}

// ---------------------------------------------------------------------------------------------
// Legacy, for the screens not yet migrated (sign-in and the shared load error): keep as is.

/** The keyboard focus ring for web Pressables: cocoa, 2px, offset so it never touches the fill. */
export function focusRing(focused?: boolean) {
  return Platform.OS === 'web' && focused
    ? ({ outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.focus, outlineOffset: 2 } as object)
    : Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as object)
      : null;
}

/**
 * Pill button. `primary` is the cocoa pill; `secondary` is paper with a cocoa ring.
 * `md` is 42px tall, `sm` 34px, `lg` 46px; `block` fills the row.
 */
export function PillButton({ label, onPress, disabled, variant = 'primary', size = 'md', block }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.pill,
        styles[size],
        primary ? styles.pillPrimary : styles.pillSecondary,
        block && styles.block,
        { opacity: disabled ? 0.4 : hovered && !pressed ? 0.92 : 1, transform: [{ scale: pressed && !disabled ? 0.98 : 1 }] },
        !primary && (hovered || pressed) && !disabled && { backgroundColor: pressed ? colors.accentSoft : colors.well },
        focusRing(focused),
      ]}
    >
      <RNText style={[styles.pillText, size === 'sm' && styles.pillTextSm, { color: primary ? colors.onAccent : colors.ink }]}>{label}</RNText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  sm: { height: 34, paddingHorizontal: 16 },
  md: { height: 42, paddingHorizontal: 20 },
  lg: { height: 46, paddingHorizontal: 22 },
  block: { alignSelf: 'stretch' },
  pillPrimary: { backgroundColor: colors.accent, boxShadow: shadow.button },
  pillSecondary: { backgroundColor: colors.surface, boxShadow: shadow.buttonQuiet },
  pillText: { fontFamily: fonts.sansMedium, ...type.button },
  pillTextSm: { ...type.button },
});
