import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { addMonths, format, startOfMonth } from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useWide } from '@/lib/useWide';
import { MonthGrid, monthRange } from '@/components/MonthGrid';
import { Body, Caption, Label } from '@/components/Type';
import { focusRing } from '@/components/Form';
import { LoadError, SkeletonRows } from '@/components/States';
import { api } from '@/lib/api';
import { dayLabel, fromYmd, timeLabel, today, ymd } from '@/lib/dates';
import { useData } from '@/lib/store';
import type { Occurrence } from '@/lib/types';
import { categoryColor, categoryLabel, colors, fonts, space, type } from '@/theme';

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
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null); // which month `occ` holds
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { start, end } = monthRange(month);
    try {
      setOcc(await api.listEvents(ymd(start), ymd(end)));
      setLoadedMonth(ymd(month));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load, versions.events]);

  // Every day with something on it (for screen readers), and the dots: one-off events and the
  // first day of a repeating one, in the category's colour. A daily routine would otherwise
  // dot every day and the grid would say nothing.
  const busy = useMemo(() => new Set(occ.map((o) => o.occurrence_start.slice(0, 10))), [occ]);
  const marked = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of occ) {
      const day = o.occurrence_start.slice(0, 10);
      if ((o.recurrence === 'none' || day === o.start.slice(0, 10)) && !m.has(day)) m.set(day, categoryColor[o.category]);
    }
    return m;
  }, [occ]);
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
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.ink2} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <View style={wide ? styles.columns : null}>
        <View style={[styles.month, wide && styles.monthCol]}>
        <View style={styles.monthNav}>
          <Pressable hitSlop={12} onPress={() => shift(-1)} accessibilityLabel="Previous month" accessibilityRole="button" style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.navBtn, hovered && { backgroundColor: colors.hover }, focusRing(focused)]}>
            <Feather name="chevron-left" size={20} color={colors.ink} />
          </Pressable>
          {!isThisMonth ? (
            <Pressable hitSlop={8} onPress={() => { setMonth(startOfMonth(new Date())); setSelected(today()); }}>
              <Caption style={{ color: colors.ink, fontFamily: fonts.sansMedium, textDecorationLine: 'underline' }}>Back to today</Caption>
            </Pressable>
          ) : <View />}
          <Pressable hitSlop={12} onPress={() => shift(1)} accessibilityLabel="Next month" accessibilityRole="button" style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.navBtn, hovered && { backgroundColor: colors.hover }, focusRing(focused)]}>
            <Feather name="chevron-right" size={20} color={colors.ink} />
          </Pressable>
        </View>

        <MonthGrid month={month} selected={selected} marked={marked} busy={busy} onSelect={(d) => {
          setSelected(d);
          const m = startOfMonth(fromYmd(d));
          if (m.getTime() !== month.getTime()) setMonth(m);
        }} />
        </View>

        <View style={wide ? styles.agendaSide : styles.agenda}>
          <Label style={styles.agendaTitle}>{agendaTitle(selected)}</Label>
          <View style={styles.group}>
          {error ? (
            <LoadError title="Couldn't load the calendar" message={error} onRetry={load} />
          ) : loadedMonth !== ymd(month) ? (
            <SkeletonRows count={2} inset={0} />
          ) : dayItems.length === 0 ? (
            <Body style={styles.empty}>Nothing planned. Ask Mocha to add a vet visit or a reminder, or add it yourself.</Body>
          ) : null}
          {!error && loadedMonth === ymd(month) && dayItems.map((o) => (
            <Pressable
              key={`${o.id}-${o.occurrence_start}`}
              onPress={() => router.push({ pathname: '/event', params: { id: String(o.id) } })}
              style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.item, (pressed || hovered) && { backgroundColor: pressed ? colors.pressed : colors.hover }, focusRing(focused)]}
            >
              <View style={styles.timeCol}>
                <Caption style={styles.time}>{o.all_day ? 'All day' : timeLabel(o.occurrence_start)}</Caption>
              </View>
              <View style={[styles.catDot, { backgroundColor: categoryColor[o.category] }]} />
              <View style={{ flex: 1 }}>
                <Body style={styles.itemTitle}>{o.title}</Body>
                <Caption>
                  {[categoryLabel[o.category], REPEAT[o.recurrence], o.reminder_minutes !== null ? 'Reminder' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Caption>
                {o.notes ? <Caption numberOfLines={2} style={{ marginTop: 2, color: colors.ink2 }}>{o.notes}</Caption> : null}
              </View>
            </Pressable>
          ))}
          <View style={styles.divider} />
          <Pressable
            onPress={() => router.push({ pathname: '/event', params: { date: selected } })}
            style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.add, (pressed || hovered) && { backgroundColor: pressed ? colors.pressed : colors.hover }, focusRing(focused)]}
          >
            <Feather name="plus" size={16} color={colors.ink} />
            <Body style={{ color: colors.ink, fontFamily: fonts.sansMedium }}>Add to this day</Body>
          </Pressable>
          </View>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  // The month sits straight on the page; the day's plan is a list between hairlines.
  month: { marginHorizontal: space.md, paddingBottom: space.sm },
  monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, paddingBottom: space.sm },
  navBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  monthCol: { flex: 3 },
  agendaSide: { flex: 2, marginRight: space.md, paddingTop: 52 },
  agenda: { marginTop: space.lg, marginHorizontal: space.lg },
  agendaTitle: { marginBottom: space.sm, color: colors.ink },
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  empty: { color: colors.ink2, marginVertical: 14 },
  item: { flexDirection: 'row', alignItems: 'flex-start', marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 12, gap: 12, borderRadius: 10 },
  itemTitle: { fontFamily: fonts.sansMedium },
  timeCol: { width: 64, paddingTop: 3 },
  time: { color: colors.ink2, ...type.secondary },
  catDot: { width: 9, height: 9, borderRadius: 5, marginTop: 8 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 14, borderRadius: 10 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
});
