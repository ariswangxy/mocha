import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { colors, fonts, shadow, type } from '@/theme';
import { today, ymd } from '@/lib/dates';
import { focusRing } from './Form';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function monthRange(month: Date) {
  return { start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) };
}

/** A quiet month grid. Days with events get a single small dot. */
export const MonthGrid = memo(function MonthGrid({
  month,
  selected,
  marked,
  busy,
  onSelect,
}: {
  month: Date;
  selected: string;
  marked: Map<string, string>;
  busy: Set<string>;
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
                style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.cell, hovered && !isSel && styles.cellHover, focusRing(focused)]}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelect(key);
                }}
                accessibilityLabel={format(d, 'EEEE, MMMM d') + (busy.has(key) ? ', has events' : '')}
                accessibilityState={{ selected: isSel }}
              >
                <View style={[styles.circle, isToday && !isSel && styles.circleToday, isSel && styles.circleSel]}>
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
                <View style={[styles.dot, { backgroundColor: marked.get(key) ?? 'transparent', opacity: inMonth ? 1 : 0.5 }]} />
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
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.sansMedium, fontSize: type.caption.fontSize, color: colors.ink2, paddingBottom: 8 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 3, borderRadius: 12 },
  cellHover: { backgroundColor: colors.hover },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  // Chosen day: a cocoa disc; today: a cocoa ring.
  circleSel: { backgroundColor: colors.accent },
  circleToday: { boxShadow: shadow.inputFocus },
  day: { fontFamily: fonts.sans, fontSize: type.bodySm.fontSize, color: colors.ink },
  dayOut: { color: colors.faint },
  dayToday: { fontFamily: fonts.sansMedium },
  daySel: { color: colors.onAccent, fontFamily: fonts.sansMedium },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 3 },
});
