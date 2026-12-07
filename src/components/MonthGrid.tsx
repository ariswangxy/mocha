import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { colors, fonts } from '@/theme';
import { today, ymd } from '@/lib/dates';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function monthRange(month: Date) {
  return { start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) };
}

/** A quiet month grid. Days with events get a single small dot. */
export const MonthGrid = memo(function MonthGrid({
  month,
  selected,
  marked,
  onSelect,
}: {
  month: Date;
  selected: string;
  marked: Set<string>;
  onSelect: (day: string) => void;
}) {
  const { start, end } = monthRange(month);
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const t = today();

  return (
    <View style={styles.wrap}>
      <View style={styles.week}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.weekday}>{w}</Text>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.week}>
          {week.map((d) => {
            const key = ymd(d);
            const inMonth = isSameMonth(d, month);
            const isSel = key === selected;
            const isToday = key === t;
            return (
              <Pressable
                key={key}
                style={styles.cell}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelect(key);
                }}
                accessibilityLabel={format(d, 'EEEE, MMMM d') + (marked.has(key) ? ', has events' : '')}
                accessibilityState={{ selected: isSel }}
              >
                <View style={[styles.circle, isSel && styles.circleSel]}>
                  <Text
                    style={[
                      styles.day,
                      !inMonth && styles.dayOut,
                      isToday && styles.dayToday,
                      isSel && styles.daySel,
                    ]}
                  >
                    {format(d, 'd')}
                  </Text>
                </View>
                <View style={[styles.dot, { opacity: marked.has(key) && !isSel ? (inMonth ? 1 : 0.4) : 0 }]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 14 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.sansMedium, fontSize: 11, color: colors.muted, letterSpacing: 1, paddingBottom: 6 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  circleSel: { backgroundColor: colors.accentSoft },
  day: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  dayOut: { color: colors.hairline },
  dayToday: { color: colors.accentText, fontFamily: fonts.sansMedium },
  daySel: { color: colors.accentText, fontFamily: fonts.sansMedium },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent, marginTop: 1 },
});
