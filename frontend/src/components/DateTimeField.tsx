import { Platform, Pressable, StyleSheet } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { colors, radius } from '@/theme';
import { Body } from './Type';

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

const styles = StyleSheet.create({
  androidPicker: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 10, borderRadius: radius.field, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
});
