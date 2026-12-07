import { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, TextInputProps, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radius, space } from '@/theme';
import { Body, Label } from './Type';

/** One labelled row in a form. */
export function Row({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Body style={styles.rowLabel}>{label}</Body>
      <View style={styles.rowValue}>{children}</View>
    </View>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? <Label style={styles.sectionTitle}>{title}</Label> : null}
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />;
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={(v) => {
        Haptics.selectionAsync();
        onChange(v);
      }}
      trackColor={{ true: colors.accent, false: colors.hairline }}
      ios_backgroundColor={colors.hairline}
    />
  );
}

/** Pill chips for picking one option. */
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
            style={[styles.chip, on && styles.chipOn]}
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

/** Native date/time picker: iOS compact inline control, Android dialog. */
export function DateTimeField({ value, mode, onChange }: { value: Date; mode: 'date' | 'time'; onChange: (d: Date) => void }) {
  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={value}
        mode={mode}
        display="compact"
        accentColor={colors.accent}
        themeVariant="light"
        minuteInterval={5}
        onChange={(_, d) => d && onChange(d)}
      />
    );
  }
  return (
    <Pressable
      onPress={() =>
        DateTimePickerAndroid.open({ value, mode, onChange: (e, d) => e.type === 'set' && d && onChange(d) })
      }
      style={styles.androidPicker}
    >
      <Body>{mode === 'date' ? format(value, 'EEE, MMM d') : format(value, 'h:mm a')}</Body>
    </Pressable>
  );
}

export function TextButton({ label, onPress, color = colors.accentText, disabled }: { label: string; onPress: () => void; color?: string; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={10} style={({ pressed }) => ({ opacity: disabled ? 0.35 : pressed ? 0.5 : 1 })}>
      <Text style={[styles.textButton, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function PillButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.pill, { opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }]}
    >
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.lg },
  sectionTitle: { marginBottom: space.sm, marginHorizontal: space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: 8,
    marginHorizontal: space.lg,
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  rowLabel: { color: colors.ink2, width: 96 },
  rowValue: { flex: 1, alignItems: 'flex-end' },
  input: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 6, textAlign: 'right', minWidth: 120 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  chipOn: { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
  chipText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink2 },
  chipTextOn: { color: colors.accentText, fontFamily: fonts.sansMedium },
  androidPicker: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.surface },
  textButton: { fontFamily: fonts.sansMedium, fontSize: 16 },
  pill: { backgroundColor: colors.accent, paddingHorizontal: 18, paddingVertical: 9, borderRadius: radius.pill },
  pillText: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.onAccent },
});
