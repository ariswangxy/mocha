import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn, focusRing } from '@/lib/utils';
import { addMonths, format, startOfMonth } from 'date-fns';
import { PageColumn, pageBand, ScreenHeader } from '@/components/ScreenHeader';
import { useWide } from '@/lib/useWide';
import { MonthGrid, monthRange } from '@/components/MonthGrid';
import { MochaNap } from '@/components/MochaCat';
import { Replay } from '@/components/Motion';
import { LoadError, SkeletonRows } from '@/components/States';
import { api } from '@/lib/api';
import { dayLabel, fromYmd, timeLabel, today, ymd } from '@/lib/dates';
import { travel } from '@/lib/motionLogic';
import { useData } from '@/lib/store';
import type { Occurrence } from '@/lib/types';
import { categoryColor, categoryLabel, colors, motion, space } from '@/theme';

const REPEAT: Record<string, string> = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month' };

function agendaTitle(day: string) {
  const rel = dayLabel(day);
  return ['Today', 'Tomorrow', 'Yesterday'].includes(rel) ? `${rel} · ${format(fromYmd(day), 'EEE, MMM d')}` : rel;
}

export default function CalendarScreen() {
  const { versions } = useData();
  const wide = useWide(); // desktop: the month and the chosen day side by side
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  // Which way the last month change went (-1 back, 1 forward): the new month slides in from that side.
  const [direction, setDirection] = useState(0);
  const goTo = (m: Date) => {
    setDirection(travel(month, m));
    setMonth(m);
  };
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
    goTo(m);
    setSelected(ymd(m.getMonth() === new Date().getMonth() && m.getFullYear() === new Date().getFullYear() ? new Date() : m));
  };

  const isThisMonth = format(month, 'yyyy-MM') === today().slice(0, 7);

  const loading = !error && loadedMonth !== ymd(month);
  const goToday = () => {
    goTo(startOfMonth(new Date()));
    setSelected(today());
  };

  const addEvent = () => router.push({ pathname: '/event', params: { date: selected } });

  // Desktop: the month's controls sit in the header, quiet, on the title's line.
  const headerControls = (
    <View className="flex-row items-center gap-1">
      {!isThisMonth || selected !== today() ? (
        <Button variant="ghost" size="sm" className="px-2.5" onPress={goToday}>
          <Text>Today</Text>
        </Button>
      ) : null}
      <Button variant="ghost" size="icon" className="size-8" onPress={() => shift(-1)} accessibilityLabel="Previous month">
        <Icon as={ChevronLeft} size={18} className="text-ink-2" />
      </Button>
      <Button variant="ghost" size="icon" className="size-8" onPress={() => shift(1)} accessibilityLabel="Next month">
        <Icon as={ChevronRight} size={18} className="text-ink-2" />
      </Button>
      <Button variant="ghost" size="icon" className="-mr-1.5 size-8" onPress={addEvent} accessibilityLabel="Add event">
        <Icon as={Plus} size={18} className="text-ink-2" />
      </Button>
    </View>
  );

  // Phones: how to move through the month, over the grid: back to today, previous and next.
  const monthControls = (
    <View className="mb-2 flex-row items-center gap-1 pl-2">
      {/* Phones name the month in the header; desktop keeps these controls there too. */}
      <View className="flex-1" />
      {!isThisMonth || selected !== today() ? (
        <Button variant="ghost" size="sm" className="px-2.5" onPress={goToday}>
          <Text>Today</Text>
        </Button>
      ) : null}
      <Button variant="ghost" size="icon" className="size-8" hitSlop={6} onPress={() => shift(-1)} accessibilityLabel="Previous month">
        <Icon as={ChevronLeft} size={18} />
      </Button>
      <Button variant="ghost" size="icon" className="size-8" hitSlop={6} onPress={() => shift(1)} accessibilityLabel="Next month">
        <Icon as={ChevronRight} size={18} />
      </Button>
    </View>
  );
  // A new month slides a little way in from the side it came from as it fades up.
  const grid = (
    <Replay on={ymd(month)} from={{ opacity: 0, x: motion.travel * direction }}>
      <MonthGrid month={month} selected={selected} marked={marked} busy={busy} onSelect={(d) => {
        setSelected(d);
        const m = startOfMonth(fromYmd(d));
        if (m.getTime() !== month.getTime()) goTo(m);
      }} />
    </Replay>
  );

  // The chosen day: its title and the one way to add something, then its plan. Choosing another
  // day brings its plan up in place.
  const agenda = (
    <Replay on={selected} from={{ opacity: 0, y: motion.rise }}>
      <View className={cn('flex-row items-center gap-3', wide ? 'mb-4' : 'mb-3 min-h-11')}>
        <Text role="heading" aria-level={2} className="text-section flex-1 font-semibold">
          {agendaTitle(selected)}
        </Text>
        {/* Desktop: adding lives in the header, beside the month's controls. */}
        {wide ? null : (
          <Button size="sm" className="gap-1.5 pl-3" onPress={addEvent}>
            <Icon as={Plus} size={16} strokeWidth={2.25} />
            <Text>Add event</Text>
          </Button>
        )}
      </View>
      {error ? (
        <LoadError title="Couldn't load the calendar" message={error} onRetry={load} inset={0} />
      ) : loading ? (
        <SkeletonRows count={2} inset={0} />
      ) : dayItems.length === 0 ? (
        <View className="my-2 flex-row items-center gap-4">
          <MochaNap width={84} />
          <View className="flex-1">
            <Text className="text-body-sm font-medium">A quiet day</Text>
            <Text className="text-meta text-ink-2">Ask Mocha to plan a vet visit or a reminder.</Text>
          </View>
        </View>
      ) : (
        dayItems.map((o) => (
          <Pressable
            key={`${o.id}-${o.occurrence_start}`}
            onPress={() => router.push({ pathname: '/event', params: { id: String(o.id) } })}
            accessibilityRole="button"
            className={cn(
              '-mx-2.5 flex-row items-start gap-3 rounded-lg px-2.5 py-3 active:bg-pressed',
              Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
              focusRing
            )}
          >
            <Text className="text-meta text-ink-2 w-16 pt-[3px]">{o.all_day ? 'All day' : timeLabel(o.occurrence_start)}</Text>
            <View className="mt-2 size-2 rounded-full" style={{ backgroundColor: categoryColor[o.category] }} />
            <View className="min-w-0 flex-1">
              <Text className="font-medium">{o.title}</Text>
              <Text className="text-meta text-ink-2">
                {[categoryLabel[o.category], REPEAT[o.recurrence], o.reminder_minutes !== null ? 'Reminder' : null].filter(Boolean).join(' · ')}
              </Text>
              {o.notes ? (
                <Text className="text-meta text-ink-2 mt-0.5" numberOfLines={2}>
                  {o.notes}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))
      )}
    </Replay>
  );

  return (
    <View className="bg-background flex-1">
      {wide ? (
        // Desktop: the month is the page's title; one calendar, the chosen day's plan beside it.
        <ScreenHeader title={format(month, 'MMMM yyyy')} trailing={headerControls} />
      ) : (
        <ScreenHeader title={format(month, 'MMMM')} subtitle={format(month, 'yyyy')} />
      )}
      <ScrollView
        style={wide ? pageBand.scroll : undefined}
        contentContainerStyle={{ paddingTop: wide ? 0 : space.sm, paddingBottom: space.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.ink2} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <PageColumn fit="full">
          {wide ? (
            // Desktop: the month, bare on the canvas, and the chosen day's plan beside it, taking
            // the room. No panel, no legend: the selected day is the focus.
            <View className="mx-6 flex-row items-start gap-8">
              <View style={{ width: MONTH_WIDTH }}>{grid}</View>
              <View className="min-w-0 flex-1">{agenda}</View>
            </View>
          ) : (
            <>
              <View className="mx-4">
                {monthControls}
                {grid}
              </View>
              <View className="mx-6 mt-6">{agenda}</View>
            </>
          )}
        </PageColumn>
      </ScrollView>
    </View>
  );
}

/** The month on desktop: seven 48px columns. */
const MONTH_WIDTH = 7 * 48;
