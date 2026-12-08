import { ReactNode, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, TextInputProps, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radius, shadow, space, type } from '@/theme';
import { Body, Label } from './Type';

/** One labelled row in a grouped card. */
/** A labelled form row. `stacked` puts the label above a full-width value, for text that must be read whole. */
export function Row({ label, children, last, stacked }: { label: string; children: ReactNode; last?: boolean; stacked?: boolean }) {
  return (
    <View style={[styles.row, stacked && styles.rowStacked, !last && styles.rowBorder]}>
      <Body style={[styles.rowLabel, stacked && styles.rowLabelStacked]}>{label}</Body>
      <View style={stacked ? styles.rowValueStacked : styles.rowValue}>{children}</View>
    </View>
  );
}

/** A titled group of rows, set straight on the page between hairlines: no box. */
export function Section({ title, children, plain }: { title?: string; children: ReactNode; plain?: boolean }) {
  return (
    <View style={styles.section}>
      {title ? <Label style={styles.sectionTitle}>{title}</Label> : null}
      <View style={plain ? null : styles.group}>{children}</View>
    </View>
  );
}

/** The keyboard focus ring for web Pressables: cocoa, 2px, offset so it never touches the fill. */
export function focusRing(focused?: boolean) {
  return Platform.OS === 'web' && focused
    ? ({ outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.focus, outlineOffset: 2 } as object)
    : Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as object)
      : null;
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />;
}

/** A multiline input that is exactly as tall as its text (the web's textarea otherwise reserves two lines). */
export function GrowingInput({ minHeight = 24, style, ...props }: TextInputProps & { minHeight?: number }) {
  const [height, setHeight] = useState<number | null>(null);
  return (
    <Input
      {...props}
      multiline
      {...(Platform.OS === 'web' ? { rows: 1 } : null)}
      onContentSizeChange={(e) => setHeight(e.nativeEvent.contentSize.height)}
      style={[style, { height: Math.max(minHeight, height ?? minHeight) }]}
    />
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={(v) => {
        Haptics.selectionAsync();
        onChange(v);
      }}
      trackColor={{ true: colors.accent, false: colors.border }}
      thumbColor={colors.surface}
      ios_backgroundColor={colors.border}
      {...({ activeThumbColor: colors.surface } as object)}
    />
  );
}

/** Pill chips for picking one option: a cocoa ring at rest; chosen is a warm tint with a firmer ring. */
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
    <View style={styles.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={({ hovered, pressed, focused }: { hovered?: boolean; pressed: boolean; focused?: boolean }) => [
              styles.chip,
              on ? styles.chipOn : (hovered || pressed) && { backgroundColor: pressed ? colors.pressed : colors.hover },
              focusRing(focused),
            ]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export { DateTimeField } from './DateTimeField';

export function TextButton({ label, onPress, color = colors.ink, disabled }: { label: string; onPress: () => void; color?: string; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        { opacity: disabled ? 0.35 : pressed ? 0.5 : hovered ? 0.7 : 1, borderRadius: 6 },
        focusRing(focused),
      ]}
    >
      <Text style={[styles.textButton, { color }]}>{label}</Text>
    </Pressable>
  );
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
      <Text style={[styles.pillText, size === 'sm' && styles.pillTextSm, { color: primary ? colors.onAccent : colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xl, marginHorizontal: space.lg },
  sectionTitle: { marginBottom: space.sm },
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingVertical: 6,
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  rowLabel: { ...type.bodySm, color: colors.ink2, width: 104 },
  rowValue: { flex: 1, alignItems: 'flex-end' },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', paddingVertical: 12, gap: 2 },
  rowLabelStacked: { width: 'auto' },
  rowValueStacked: { alignItems: 'stretch' },
  input: { fontFamily: fonts.sans, ...type.body, color: colors.ink, paddingVertical: 6, textAlign: 'right', minWidth: 120 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  chip: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    boxShadow: shadow.buttonQuiet,
  },
  chipOn: { backgroundColor: colors.accentSoft, boxShadow: shadow.inputFocus },
  chipText: { fontFamily: fonts.sans, ...type.button, color: colors.ink },
  chipTextOn: { fontFamily: fonts.sansMedium },
  textButton: { fontFamily: fonts.sansMedium, ...type.button },
  pill: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  sm: { height: 34, paddingHorizontal: 16 },
  md: { height: 42, paddingHorizontal: 20 },
  lg: { height: 46, paddingHorizontal: 22 },
  block: { alignSelf: 'stretch' },
  pillPrimary: { backgroundColor: colors.accent, boxShadow: shadow.button },
  pillSecondary: { backgroundColor: colors.surface, boxShadow: shadow.buttonQuiet },
  pillText: { fontFamily: fonts.sansMedium, ...type.button },
  pillTextSm: { ...type.button },
});
