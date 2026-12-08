import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { addMonths, format, startOfMonth } from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useWide } from '@/lib/useWide';
import { MonthGrid, monthRange } from '@/components/MonthGrid';
import { Body, Caption, Label, Serif } from '@/components/Type';
import { Notice } from '@/components/Chat';
import { api } from '@/lib/api';
import { dayLabel, fromYmd, timeLabel, today, ymd } from '@/lib/dates';
import { useData } from '@/lib/store';
import type { Occurrence } from '@/lib/types';
import { categoryColor, categoryLabel, colors, fonts, space } from '@/theme';

const REPEAT: Record<string, string> = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month' };

function agendaTitle(day: string) {
  const rel = dayLabel(day);
  return ['Today', 'Tomorrow', 'Yesterday'].includes(rel) ? `${rel} · ${format(fromYmd(day), 'EEE, MMM d')}` : rel;
}

export default function CalendarScreen() {
  const { versions } = useData();
  const wide = useWide(); // desktop: the month and the chosen day side by side
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(today());
  const [occ, setOcc] = useState<Occurrence[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { start, end } = monthRange(month);
    try {
      setOcc(await api.listEvents(ymd(start), ymd(end)));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load, versions.events]);

  const marked = useMemo(() => new Set(occ.map((o) => o.occurrence_start.slice(0, 10))), [occ]);
  const dayItems = useMemo(() => occ.filter((o) => o.occurrence_start.startsWith(selected)), [occ, selected]);

  const shift = (n: number) => {
    const m = addMonths(month, n);
    setMonth(m);
    setSelected(ymd(m.getMonth() === new Date().getMonth() && m.getFullYear() === new Date().getFullYear() ? new Date() : m));
  };

  const isThisMonth = format(month, 'yyyy-MM') === today().slice(0, 7);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={format(month, 'MMMM')}
        subtitle={format(month, 'yyyy')}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: space.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.accent} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <View style={wide ? styles.columns : null}>
        <View style={wide ? styles.monthCol : null}>
        <View style={styles.monthNav}>
          <Pressable hitSlop={12} onPress={() => shift(-1)} accessibilityLabel="Previous month">
            <Feather name="chevron-left" size={20} color={colors.ink2} />
          </Pressable>
          {!isThisMonth ? (
            <Pressable hitSlop={8} onPress={() => { setMonth(startOfMonth(new Date())); setSelected(today()); }}>
              <Caption style={{ color: colors.accentText }}>Today</Caption>
            </Pressable>
          ) : <View />}
          <Pressable hitSlop={12} onPress={() => shift(1)} accessibilityLabel="Next month">
            <Feather name="chevron-right" size={20} color={colors.ink2} />
          </Pressable>
        </View>

        <MonthGrid month={month} selected={selected} marked={marked} onSelect={(d) => {
          setSelected(d);
          const m = startOfMonth(fromYmd(d));
          if (m.getTime() !== month.getTime()) setMonth(m);
        }} />
        </View>

        <View style={wide ? styles.agendaSide : styles.agenda}>
          <Label style={styles.agendaTitle}>{agendaTitle(selected)}</Label>
          {error ? <Notice text={error} tone="error" /> : null}
          {dayItems.length === 0 && !error ? <Serif style={styles.empty}>Nothing planned.</Serif> : null}
          {dayItems.map((o) => (
            <Pressable
              key={`${o.id}-${o.occurrence_start}`}
              onPress={() => router.push({ pathname: '/event', params: { id: String(o.id) } })}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
            >
              <View style={styles.timeCol}>
                <Caption style={styles.time}>{o.all_day ? 'All day' : timeLabel(o.occurrence_start)}</Caption>
              </View>
              <View style={[styles.bar, { backgroundColor: categoryColor[o.category] }]} />
              <View style={{ flex: 1 }}>
                <Serif>{o.title}</Serif>
                <Caption>
                  {[categoryLabel[o.category], REPEAT[o.recurrence], o.reminder_minutes !== null ? 'Reminder' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Caption>
                {o.notes ? <Caption numberOfLines={2} style={{ marginTop: 2, color: colors.ink2 }}>{o.notes}</Caption> : null}
              </View>
            </Pressable>
          ))}
          <Pressable
            onPress={() => router.push({ pathname: '/event', params: { date: selected } })}
            style={({ pressed }) => [styles.add, pressed && { opacity: 0.5 }]}
          >
            <Feather name="plus" size={16} color={colors.accentText} />
            <Body style={{ color: colors.accentText }}>Add to this day</Body>
          </Pressable>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  monthCol: { flex: 3 },
  agendaSide: { flex: 2, marginLeft: space.md, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.hairline, minHeight: 360 },
  agenda: { marginTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, paddingTop: space.lg },
  agendaTitle: { marginHorizontal: space.lg, marginBottom: space.sm },
  empty: { marginHorizontal: space.lg, color: colors.ink2, fontFamily: fonts.displayItalic, marginVertical: space.sm },
  item: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.lg, paddingVertical: 12, gap: 12 },
  timeCol: { width: 64, paddingTop: 4 },
  time: { color: colors.ink2 },
  bar: { width: 2, alignSelf: 'stretch', borderRadius: 1, marginVertical: 3 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.lg, paddingVertical: space.md },
});
