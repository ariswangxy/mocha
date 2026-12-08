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
import { LoadError, SkeletonRows } from '@/components/States';
import { api } from '@/lib/api';
import { dayLabel, hmLabel, today } from '@/lib/dates';
import { useData } from '@/lib/store';
import { usePet } from '@/lib/pet';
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
    const open = tasks.filter((x) => !x.completed);
    return {
      // Today: overdue, due today, or undated (undated last).
      todayList: open.filter((x) => !x.due_date || x.due_date <= t),
      upcoming: open.filter((x) => x.due_date && x.due_date > t),
      done: tasks.filter((x) => x.completed),
      // Something was ticked off today (completed_at is the server's local time).
      doneToday: tasks.some((x) => x.completed && x.completed_at?.slice(0, 10) === t),
    };
  }, [tasks]);

  const toggle = async (task: Task) => {
    Haptics.impactAsync(task.completed ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTasks((ts) => ts.map((x) => (x.id === task.id ? { ...x, completed: !x.completed } : x)));
    setActionError(null);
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
      await api.createTask({ title });
      Haptics.selectionAsync();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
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
                  <Text className="text-body-sm text-ink-2 my-4 max-w-[520px]">
                    {doneToday ? 'All done for today.' : `Nothing for today. Tell Mocha about ${pet?.name ? `${pet.name}’s` : 'your cat’s'} routine and it will suggest what to add.`}
                  </Text>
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
            <View className="mx-6 mt-8">
              <Button
                variant="ghost"
                size="sm"
                className="-mx-3 mb-1 gap-1.5 self-start px-3"
                aria-expanded={showDone}
                accessibilityState={{ expanded: showDone }}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setShowDone((v) => !v);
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
  return (
    <View className="mx-6 mt-8">
      <View className="mb-2 flex-row items-baseline gap-2">
        <Text role="heading" aria-level={2} className="text-section font-semibold">{title}</Text>
        {count ? <Text className="text-meta text-ink-2">{count}</Text> : null}
      </View>
      <View className="border-hairline border-y">{children}</View>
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
  // The divider sits on a plain wrapper so it stays straight; the row's hover tint is rounded.
  // The checkbox is a sibling laid over the row, not inside it: two buttons can't nest.
  return (
    <View className={cn('relative', !first && 'border-hairline border-t')}>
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
        <Text className={cn(task.completed && 'text-ink-2 line-through')}>{task.title}</Text>
        {meta ? (
          <Text className={cn('text-meta', overdue ? 'text-foreground font-medium' : 'text-ink-2')}>{overdue ? `Still open · ${meta}` : meta}</Text>
        ) : null}
      </Pressable>
      <View className="absolute left-0 top-[13px]">
        <Checkbox checked={task.completed} onCheckedChange={() => onToggle(task)} accessibilityLabel={task.title} />
      </View>
    </View>
  );
}
