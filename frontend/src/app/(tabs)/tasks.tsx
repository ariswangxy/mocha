import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, LayoutAnimation, Platform, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn, focusRing } from '@/lib/utils';
import * as Haptics from 'expo-haptics';
import { PageColumn, ScreenHeader } from '@/components/ScreenHeader';
import { Notice } from '@/components/Chat';
import { MochaCat, MochaNap } from '@/components/MochaCat';
import { LoadError, SkeletonRows } from '@/components/States';
import { api } from '@/lib/api';
import { dayLabel, hmLabel, today } from '@/lib/dates';
import { useData } from '@/lib/store';
import { usePet } from '@/lib/pet';
import { transitionName, withViewTransition } from '@/lib/motion';
import type { Task } from '@/lib/types';
import { colors, space } from '@/theme';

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

  const load = useCallback(async () => {
    try {
      setTasks(await api.listTasks());
      setLoaded(true);
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, versions.tasks]);

  const pet = usePet();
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
    if (task.completed) {
      // Back into the open list: the rows make room for it.
      withViewTransition(flip);
    } else {
      flip();
      setSettling((s) => new Set(s).add(task.id));
      setTimeout(() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        withViewTransition(() =>
          setSettling((s) => {
            const next = new Set(s);
            next.delete(task.id);
            return next;
          })
        );
      }, 650);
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
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      // The new row slides in and the rest make room.
      withViewTransition(() => setTasks((ts) => [...ts, created]));
      bump(['tasks']);
    } catch (e) {
      setDraft(title);
      setActionError(`Couldn't add that task. ${(e as Error).message}`);
    }
  };

  const openCount = todayList.length + upcoming.length;

  return (
    <View className="bg-background flex-1">
      <ScreenHeader title="Tasks" subtitle={!loaded ? ' ' : openCount ? `${openCount} open` : 'All clear'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: space.lg, paddingBottom: space.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.ink2} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        >
          <PageColumn>
          {/* The one way to add a task: type and press return (or Add); Details opens the full editor. */}
          <View className="bg-card border-border mx-6 min-h-[52px] flex-row items-center gap-2 rounded-xl border py-1 pl-3.5 pr-1.5">
            <Icon as={Plus} size={18} className="text-placeholder" />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={quickAdd}
              placeholder="Add a task"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              accessibilityLabel="Add a task"
              className={cn('text-foreground font-sans text-body flex-1 py-2.5', Platform.select({ web: 'outline-none' }))}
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

          {actionError ? <View className="mt-3"><Notice text={actionError} tone="error" /></View> : null}
          {loaded && loadError ? <View className="mt-3"><Notice text={loadError} tone="error" /></View> : null}

          {!loaded ? (
            <TaskGroup title="Today">
              {loadError ? <LoadError title="Couldn't load your tasks" message={loadError} onRetry={load} inset={0} /> : <SkeletonRows inset={0} />}
            </TaskGroup>
          ) : (
            <>
              <TaskGroup title="Today" count={todayList.length}>
                {todayList.length === 0 ? (
                  <View className="my-3 flex-row items-center gap-4">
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
                  todayList.map((t, i) => <TaskRow key={t.id} task={t} onToggle={toggle} first={i === 0} />)
                )}
              </TaskGroup>
              {upcoming.length ? (
                <TaskGroup title="Upcoming" count={upcoming.length}>
                  {upcoming.map((t, i) => <TaskRow key={t.id} task={t} onToggle={toggle} first={i === 0} />)}
                </TaskGroup>
              ) : null}
            </>
          )}

          {done.length ? (
            <View ref={transitionName('group-completed')} className="mx-6 mt-8">
              <Button
                variant="ghost"
                size="sm"
                className={cn('-mx-3 mb-1 gap-1.5 self-start px-3', Platform.select({ web: 'md:-mx-2.5 md:px-2.5' }))}
                aria-expanded={showDone}
                accessibilityState={{ expanded: showDone }}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  withViewTransition(() => setShowDone((v) => !v));
                }}
              >
                <Text className="text-section font-semibold">Completed</Text>
                <Text className="text-ink-2">{done.length}</Text>
                <Icon as={showDone ? ChevronUp : ChevronDown} size={16} className="text-ink-2" />
              </Button>
              {showDone ? (
                <View className="border-hairline border-y">
                  {done.slice(0, 50).map((t, i) => <TaskRow key={t.id} task={t} onToggle={toggle} first={i === 0} />)}
                </View>
              ) : null}
            </View>
          ) : null}
          </PageColumn>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** A titled group of tasks between hairlines, with its count beside the title. */
function TaskGroup({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  // Named so heading and rules travel with the rows when the list reflows.
  const slug = title.toLowerCase();
  return (
    <View className="mx-6 mt-8">
      <View ref={transitionName(`head-${slug}`)} className="mb-2 flex-row items-baseline gap-2">
        <Text role="heading" aria-level={2} className="text-section font-semibold">{title}</Text>
        {count ? <Text className="text-meta text-ink-2">{count}</Text> : null}
      </View>
      <View ref={transitionName(`list-${slug}`)} className="border-hairline border-y">{children}</View>
    </View>
  );
}

/**
 * One task: the shared round checkbox, then the title and when it's due. The row opens the task;
 * the checkbox ticks it off. Overdue is said calmly: "Still open" in firmer type, never red.
 */
function TaskRow({ task, onToggle, first }: { task: Task; onToggle: (t: Task) => void; first?: boolean }) {
  const overdue = !task.completed && task.due_date && task.due_date < today();
  const meta = [
    task.due_date ? dayLabel(task.due_date) : null,
    task.due_time ? hmLabel(task.due_time) : null,
    task.recurrence !== 'none' ? `Repeats ${task.recurrence}` : null,
  ].filter(Boolean).join(' · ');
  // A tick sends one soft ring out from the checkbox; the key restarts it on each tick.
  const [ripple, setRipple] = useState(0);
  // The divider sits on a plain wrapper so it stays straight; the row's hover tint is rounded.
  // The checkbox is a sibling laid over the row, not inside it: two buttons can't nest.
  return (
    <View ref={transitionName(`task-${task.id}`)} className={cn('relative', !first && 'border-hairline border-t')}>
      <Pressable
        onPress={() => router.push({ pathname: '/task', params: { id: String(task.id) } })}
        accessibilityRole="button"
        accessibilityLabel={`${task.title}${meta ? `, ${meta}` : ''}`}
        className={cn(
          '-mx-2.5 min-h-14 rounded-lg py-3 pl-[46px] pr-2.5 active:bg-pressed',
          Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
          focusRing
        )}
      >
        <Text className={cn(Platform.select({ web: 'transition-colors duration-200' }), task.completed && 'text-ink-2 line-through')}>{task.title}</Text>
        {meta ? (
          <Text className={cn('text-meta', overdue ? 'text-foreground font-medium' : 'text-ink-2')}>{overdue ? `Still open · ${meta}` : meta}</Text>
        ) : null}
      </Pressable>
      <View className="absolute left-0 top-[13px]">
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
