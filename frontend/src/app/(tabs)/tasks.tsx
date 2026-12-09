import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn, focusRing } from '@/lib/utils';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { PageColumn, pageBand, ScreenHeader } from '@/components/ScreenHeader';
import { Notice } from '@/components/Chat';
import { MochaCat, MochaNap } from '@/components/MochaCat';
import { useScreenActive } from '@/components/Motion';
import { LoadError, SkeletonRows } from '@/components/States';
import { api } from '@/lib/api';
import { dayLabel, hmLabel, today } from '@/lib/dates';
import { useData } from '@/lib/store';
import { usePetState } from '@/lib/pet';
import { useWide } from '@/lib/useWide';
import { transitionName, withViewTransition } from '@/lib/motion';
import { listChanged } from '@/lib/motionLogic';
import { animateLayout } from '@/lib/reduceMotion';
import type { Task } from '@/lib/types';
import { colors, space } from '@/theme';

/** How long a ticked row stays, checked, before the list closes up (ms): long enough to see the tick. */
const SETTLE = 650;

/** What a row shows and where it sits: a change in any of these is worth seeing. */
const rowKey = (t: Task) => `${t.id}:${t.completed ? 1 : 0}:${t.due_date ?? ''}:${t.due_time ?? ''}:${t.title}`;

export default function TasksScreen() {
  const { versions, bump } = useData();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // A failed tick or add; kept apart so the reload that follows doesn't erase it.
  const [actionError, setActionError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Just ticked: the row stays a moment, checked, so the tick is seen; then the list closes up.
  const [settling, setSettling] = useState<Set<number>>(() => new Set());
  // One pending close-up per row: ticking again replaces it, and leaving the screen cancels them all.
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);
  const settled = (id: number) =>
    setSettling((s) => {
      if (!s.has(id)) return s;
      const next = new Set(s);
      next.delete(id);
      return next;
    });

  // A reload that changes what's on screen (a task deleted or moved in its editor, pulled to
  // refresh) glides like a tick does, but only when this list is showing and already loaded.
  const active = useScreenActive();
  const view = useRef({ active, tasks, loaded });
  useEffect(() => {
    view.current = { active, tasks, loaded };
  }, [active, tasks, loaded]);

  const load = useCallback(async () => {
    try {
      const next = await api.listTasks();
      const apply = () => {
        setTasks(next);
        setLoaded(true);
        setLoadError(null);
      };
      const { active: showing, tasks: shown, loaded: ready } = view.current;
      if (showing && ready && listChanged(shown, next, rowKey)) {
        animateLayout();
        withViewTransition(apply);
      } else apply();
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, versions.tasks]);

  const petState = usePetState();
  const pet = petState.data;
  const wide = useWide();
  const { todayList, upcoming, done, doneToday } = useMemo(() => {
    const t = today();
    const open = tasks.filter((x) => !x.completed || settling.has(x.id));
    return {
      // Today: overdue, due today, or undated (undated last).
      todayList: open.filter((x) => !x.due_date || x.due_date <= t),
      upcoming: open.filter((x) => x.due_date && x.due_date > t),
      done: tasks.filter((x) => x.completed && !settling.has(x.id)),
      // Something was ticked off today (completed_at is the server's local time).
      doneToday: tasks.some((x) => x.completed && x.completed_at?.slice(0, 10) === t),
    };
  }, [tasks, settling]);

  const toggle = async (task: Task) => {
    Haptics.impactAsync(task.completed ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    setActionError(null);
    const flip = () => setTasks((ts) => ts.map((x) => (x.id === task.id ? { ...x, completed: !x.completed } : x)));
    const pending = timers.current.get(task.id);
    if (pending) {
      clearTimeout(pending);
      timers.current.delete(task.id);
    }
    if (task.completed && settling.has(task.id)) {
      // Unticked while it was still settling: it never left, so it simply stays open.
      flip();
      settled(task.id);
    } else if (task.completed) {
      // Back into the open list: the rows make room for it.
      animateLayout();
      withViewTransition(flip);
    } else {
      flip();
      setSettling((s) => new Set(s).add(task.id));
      timers.current.set(
        task.id,
        setTimeout(() => {
          timers.current.delete(task.id);
          animateLayout();
          withViewTransition(() => settled(task.id));
        }, SETTLE)
      );
    }
    try {
      await (task.completed ? api.uncompleteTask(task.id) : api.completeTask(task.id));
    } catch (e) {
      setActionError(`Couldn't update “${task.title}”. ${(e as Error).message}`);
    }
    bump(['tasks']);
  };

  const quickAdd = async () => {
    const title = draft.trim();
    if (!title) return;
    setDraft('');
    setActionError(null);
    try {
      const created = await api.createTask({ title });
      Haptics.selectionAsync();
      animateLayout();
      // The new row slides in and the rest make room.
      withViewTransition(() => setTasks((ts) => [...ts, created]));
      bump(['tasks']);
    } catch (e) {
      setDraft(title);
      setActionError(`Couldn't add that task. ${(e as Error).message}`);
    }
  };

  const openCount = todayList.length + upcoming.length;
  // Upcoming, by day: each day a small heading over its rows, so the date is said once.
  const upcomingByDay = useMemo(() => {
    const m = new Map<string, Task[]>();
    for (const t of upcoming) m.set(t.due_date!, [...(m.get(t.due_date!) ?? []), t]);
    return [...m.entries()];
  }, [upcoming]);

  // The one way to add a task: type and press return (or Add); Details opens the full editor.
  // It sits at the foot of Today, on the same line as the task titles, like the next row to fill in.
  const quickAddRow = (
    <View className="relative min-h-12 flex-row items-center gap-2">
      <View className="absolute left-0 top-0 h-12 w-5 items-center justify-center">
        <Icon as={Plus} size={16} strokeWidth={2} className="text-placeholder" />
      </View>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={quickAdd}
        placeholder="Add a task"
        placeholderTextColor={colors.muted}
        returnKeyType="done"
        accessibilityLabel="Add a task"
        className={cn('text-foreground font-sans text-body flex-1 py-3 pl-9', Platform.select({ web: 'outline-none' }))}
      />
      {draft.trim() ? (
        <>
          <Button variant="ghost" size="sm" className="px-3" onPress={() => router.push({ pathname: '/task', params: { title: draft.trim() } })}>
            <Text className="text-ink-2">Details</Text>
          </Button>
          <Button size="sm" onPress={quickAdd}>
            <Text>Add</Text>
          </Button>
        </>
      ) : null}
    </View>
  );

  return (
    <View className="bg-background flex-1">
      <ScreenHeader title="Tasks" subtitle={!loaded ? ' ' : openCount ? `${openCount} open` : 'All clear'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={wide ? pageBand.scroll : undefined}
          contentContainerStyle={{ paddingTop: wide ? 0 : space.sm, paddingBottom: space.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.ink2} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        >
          {/* A daily care planner in the reading column Chat uses: Today leads, then the days ahead. */}
          <PageColumn fit="full">
          {actionError ? <View className="mx-6 mb-3"><Notice text={actionError} tone="error" /></View> : null}
          {loaded && loadError ? <View className="mx-6 mb-3"><Notice text={loadError} tone="error" /></View> : null}

          <TaskGroup title="Today" lead={!wide} aside={wide ? undefined : format(new Date(), 'EEEE, MMMM d')} count={loaded && !wide ? todayList.length : undefined} quiet={wide}>
            {/* The empty day speaks of her by name, so it waits for her record as well as the list. */}
            {!loaded || (petState.loading && todayList.length === 0) ? (
              loadError ? <LoadError title="Couldn't load your tasks" message={loadError} onRetry={load} inset={0} /> : <SkeletonRows inset={0} />
            ) : todayList.length === 0 ? (
              <View className="my-2 flex-row items-center gap-4">
                {doneToday ? (
                  <View className="w-[84px] items-center">
                    <MochaCat size={64} mood="happy" />
                  </View>
                ) : (
                  <MochaNap width={84} />
                )}
                <View className="flex-1">
                  <Text className="text-body-sm font-medium">{doneToday ? 'All done for today' : 'Nothing for today'}</Text>
                  <Text className="text-meta text-ink-2">
                    {doneToday
                      ? `${pet?.name ? `${pet.name}’s` : 'Your cat’s'} all set.`
                      : `Tell Mocha about ${pet?.name ? `${pet.name}’s` : 'your cat’s'} routine.`}
                  </Text>
                </View>
              </View>
            ) : (
              todayList.map((t) => <TaskRow key={t.id} task={t} onToggle={toggle} hideDate={t.due_date === today()} />)
            )}
            {quickAddRow}
          </TaskGroup>

          {loaded && upcoming.length ? (
            <TaskGroup title="Upcoming" count={wide ? undefined : upcoming.length} quiet={wide}>
              {upcomingByDay.map(([day, items]) => (
                <View key={day} className="mt-2 first:mt-0">
                  <Text className="text-caption text-ink-2 mb-0.5 font-medium">{dayLabel(day)}</Text>
                  {items.map((t) => <TaskRow key={t.id} task={t} onToggle={toggle} hideDate />)}
                </View>
              ))}
            </TaskGroup>
          ) : null}

          {done.length ? (
            <View ref={transitionName('group-completed')} className="mx-6 mt-8">
              <Button
                variant="ghost"
                size="sm"
                className={cn('-mx-3 mb-1 gap-1.5 self-start px-3', Platform.select({ web: 'md:-mx-2.5 md:px-2.5' }))}
                aria-expanded={showDone}
                accessibilityState={{ expanded: showDone }}
                onPress={() => {
                  animateLayout();
                  withViewTransition(() => setShowDone((v) => !v));
                }}
              >
                {wide ? (
                  // Desktop: a quiet line, like the group labels; the list opens under it.
                  <Text className="text-meta text-faint font-medium">{done.length} completed</Text>
                ) : (
                  <>
                    <Text className="text-section font-semibold">Completed</Text>
                    <Text className="text-ink-2">{done.length}</Text>
                  </>
                )}
                <Icon as={showDone ? ChevronUp : ChevronDown} size={16} className={wide ? 'text-faint' : 'text-ink-2'} />
              </Button>
              {showDone ? done.slice(0, 50).map((t) => <TaskRow key={t.id} task={t} onToggle={toggle} />) : null}
            </View>
          ) : null}
          </PageColumn>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * A group of tasks under its heading. No rules and no box: the heading and 32px of air above it
 * make the group. `lead` is the day's group (Today): a larger title with the date beside it.
 */
function TaskGroup({ title, count, lead, aside, quiet, children }: { title: string; count?: number; lead?: boolean; aside?: string; quiet?: boolean; children: React.ReactNode }) {
  // Named so heading and rows travel together when the list reflows.
  const slug = title.toLowerCase();
  return (
    // Desktop (quiet): the first group starts the page; the rest are a section apart, 16px under their heading.
    <View className={cn('mx-6', lead ? 'mt-4' : quiet && title === 'Today' ? 'mt-0' : 'mt-8')}>
      <View ref={transitionName(`head-${slug}`)} className={cn('flex-row items-baseline gap-2', lead ? 'mb-2' : quiet ? 'mb-4' : 'mb-1')}>
        {/* Desktop: a quiet label over its rows (the page title already leads). */}
        <Text role="heading" aria-level={2} className={cn(quiet ? 'text-meta text-faint font-medium' : 'font-semibold', !quiet && (lead ? 'text-heading' : 'text-section'))}>{title}</Text>
        {count ? <Text className="text-meta text-ink-2">{count}</Text> : null}
        {aside ? <Text className="text-meta text-ink-2 ml-auto">{aside}</Text> : null}
      </View>
      <View ref={transitionName(`list-${slug}`)}>{children}</View>
    </View>
  );
}

/**
 * One task: the shared round checkbox, then the title and when it's due. The row opens the task;
 * the checkbox ticks it off. Overdue is said calmly: "Still open" in firmer type, never red.
 * `hideDate` when the row already sits under its day.
 */
function TaskRow({ task, onToggle, hideDate }: { task: Task; onToggle: (t: Task) => void; hideDate?: boolean }) {
  const overdue = !task.completed && task.due_date && task.due_date < today();
  const meta = [
    task.due_date && !hideDate ? dayLabel(task.due_date) : null,
    task.due_time ? hmLabel(task.due_time) : null,
    task.recurrence !== 'none' ? `Repeats ${task.recurrence}` : null,
  ].filter(Boolean).join(' · ');
  // A tick sends one soft ring out from the checkbox; the key restarts it on each tick.
  const [ripple, setRipple] = useState(0);
  // The row's hover tint is rounded and bleeds past the text edge; there are no dividers.
  // The checkbox is a sibling laid over the row, not inside it: two buttons can't nest.
  return (
    <View ref={transitionName(`task-${task.id}`)} className="relative">
      <Pressable
        onPress={() => router.push({ pathname: '/task', params: { id: String(task.id) } })}
        accessibilityRole="button"
        accessibilityLabel={`${task.title}${meta ? `, ${meta}` : ''}`}
        className={cn(
          '-mx-2.5 min-h-12 justify-center rounded-lg py-2.5 pl-[46px] pr-2.5 active:bg-pressed',
          Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
          focusRing
        )}
      >
        <Text className={cn(Platform.select({ web: 'transition-colors duration-200' }), task.completed && 'text-ink-2 line-through')}>{task.title}</Text>
        {meta ? (
          <Text className={cn('text-meta', overdue ? 'text-foreground font-medium' : 'text-ink-2')}>{overdue ? `Still open · ${meta}` : meta}</Text>
        ) : null}
      </Pressable>
      <View className="absolute left-0 top-3">
        {ripple && Platform.OS === 'web' ? (
          <View key={ripple} pointerEvents="none" className="mocha-ripple border-primary absolute left-0 top-0 size-5 rounded-full border-[1.5px]" />
        ) : null}
        <Checkbox
          checked={task.completed}
          onCheckedChange={() => {
            if (!task.completed) setRipple((r) => r + 1);
            onToggle(task);
          }}
          accessibilityLabel={task.title}
        />
      </View>
    </View>
  );
}
