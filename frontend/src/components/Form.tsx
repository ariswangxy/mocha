import { ReactNode, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, TextInputProps, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, fonts, gradient, radius, shadow, space, type } from '@/theme';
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

/** A titled group of rows on a white card with a half-pixel ring (Lovable's list card). */
export function Section({ title, children, plain }: { title?: string; children: ReactNode; plain?: boolean }) {
  return (
    <View style={styles.section}>
      {title ? <Label style={styles.sectionTitle}>{title}</Label> : null}
      <View style={plain ? null : styles.card}>{children}</View>
    </View>
  );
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
      trackColor={{ true: colors.focus, false: 'rgba(0, 0, 0, 0.12)' }}
      thumbColor={colors.surface}
      ios_backgroundColor="rgba(0, 0, 0, 0.12)"
      {...({ activeThumbColor: colors.surface } as object)}
    />
  );
}

/** Pill chips for picking one option: outlined at rest, inverse (near-black) when chosen. */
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
            style={({ hovered, pressed }) => [styles.chip, on ? styles.chipOn : (hovered || pressed) && { backgroundColor: pressed ? colors.pressed : colors.hover }]}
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
    <Pressable onPress={onPress} disabled={disabled} hitSlop={10} style={({ pressed, hovered }) => ({ opacity: disabled ? 0.35 : pressed ? 0.5 : hovered ? 0.7 : 1 })}>
      <Text style={[styles.textButton, { color }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Lovable's pill button. `primary` is the near-black inverse button with inner highlights;
 * `secondary` is white with a neutral ring. `md` is 42px tall, `sm` 32px; `block` fills the row.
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
      style={({ pressed, hovered }) => [
        styles.pill,
        styles[size],
        primary ? styles.pillPrimary : styles.pillSecondary,
        block && styles.block,
        { opacity: disabled ? 0.4 : hovered && !pressed ? 0.92 : 1, transform: [{ scale: pressed && !disabled ? 0.98 : 1 }] },
        !primary && (hovered || pressed) && !disabled && { backgroundColor: pressed ? '#F2F2F2' : '#F8F8F8' },
      ]}
    >
      <Text style={[styles.pillText, size === 'sm' && styles.pillTextSm, { color: primary ? colors.onAccent : colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.lg, marginHorizontal: space.md },
  sectionTitle: { marginBottom: space.sm, marginHorizontal: 4 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, boxShadow: shadow.surface, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: space.md,
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  rowLabel: { color: colors.ink2, width: 96 },
  rowValue: { flex: 1, alignItems: 'flex-end' },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', paddingVertical: 12, gap: 2 },
  rowLabelStacked: { width: 'auto' },
  rowValueStacked: { alignItems: 'stretch' },
  input: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 6, textAlign: 'right', minWidth: 120 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  chip: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    boxShadow: shadow.buttonNeutral,
  },
  chipOn: { backgroundColor: colors.accent, boxShadow: shadow.buttonInverse, backgroundImage: gradient.buttonInverse },
  chipText: { fontFamily: fonts.sans, ...type.uiSm, color: colors.ink },
  chipTextOn: { color: colors.onAccent },
  textButton: { fontFamily: fonts.sansMedium, ...type.ui },
  pill: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  sm: { height: 32, paddingHorizontal: 14 },
  md: { height: 42, paddingHorizontal: 20 },
  lg: { height: 44, paddingHorizontal: 20 },
  block: { alignSelf: 'stretch' },
  pillPrimary: { backgroundColor: colors.accent, backgroundImage: gradient.buttonInverse, boxShadow: shadow.buttonInverse },
  pillSecondary: { backgroundColor: colors.surface, backgroundImage: gradient.buttonNeutral, boxShadow: shadow.buttonNeutral },
  pillText: { fontFamily: fonts.sansMedium, ...type.ui },
  pillTextSm: { ...type.uiSm },
});
