import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, LayoutAnimation, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Body, Caption, Label } from '@/components/Type';
import { focusRing } from '@/components/Form';
import { Notice } from '@/components/Chat';
import { LoadError, SkeletonRows } from '@/components/States';
import { api } from '@/lib/api';
import { dayLabel, hmLabel, today } from '@/lib/dates';
import { useData } from '@/lib/store';
import { usePet } from '@/lib/pet';
import type { Task } from '@/lib/types';
import { colors, fonts, radius, shadow, space, type } from '@/theme';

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
    <View style={styles.screen}>
      <ScreenHeader title="Tasks" subtitle={!loaded ? ' ' : openCount ? `${openCount} open` : 'All clear'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: space.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.ink2} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        >
          <View style={styles.addRow}>
            <Feather name="plus" size={18} color={colors.muted} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={quickAdd}
              placeholder="Add a task"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={styles.addInput}
            />
            {draft.trim() ? (
              <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/task', params: { title: draft.trim() } })}>
                <Caption style={{ color: colors.ink, fontFamily: fonts.sansMedium, textDecorationLine: 'underline' }}>Details</Caption>
              </Pressable>
            ) : null}
          </View>

          {actionError ? <Notice text={actionError} tone="error" /> : null}
          {loaded && loadError ? <Notice text={loadError} tone="error" /> : null}

          {!loaded ? (
            <View style={styles.section}>
              <Label style={styles.sectionTitle}>Today</Label>
              <View style={styles.group}>
                {loadError ? <LoadError title="Couldn't load your tasks" message={loadError} onRetry={load} /> : <SkeletonRows inset={0} />}
              </View>
            </View>
          ) : (
            <>
              <TaskSection title="Today" tasks={todayList} onToggle={toggle} empty={doneToday ? 'All done for today.' : `Nothing for today. Tell Mocha about ${pet?.name ? `${pet.name}’s` : 'your cat’s'} routine and it will suggest what to add.`} />
              {upcoming.length ? <TaskSection title="Upcoming" tasks={upcoming} onToggle={toggle} /> : null}
            </>
          )}

          {done.length ? (
            <View style={styles.section}>
              <Pressable
                style={styles.doneToggle}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setShowDone((v) => !v);
                }}
              >
                <Label>Completed · {done.length}</Label>
                <Feather name={showDone ? 'chevron-up' : 'chevron-down'} size={14} color={colors.muted} />
              </Pressable>
              {showDone ? (
                <View style={styles.group}>
                  {done.slice(0, 50).map((t, i) => <TaskRow key={t.id} task={t} onToggle={toggle} first={i === 0} />)}
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function TaskSection({ title, tasks, onToggle, empty }: { title: string; tasks: Task[]; onToggle: (t: Task) => void; empty?: string }) {
  return (
    <View style={styles.section}>
      <Label style={styles.sectionTitle}>{title}</Label>
      <View style={styles.group}>
        {tasks.length === 0 && empty ? <Body style={styles.empty}>{empty}</Body> : null}
        {tasks.map((t, i) => (
          <TaskRow key={t.id} task={t} onToggle={onToggle} first={i === 0} />
        ))}
      </View>
    </View>
  );
}

function TaskRow({ task, onToggle, first }: { task: Task; onToggle: (t: Task) => void; first?: boolean }) {
  const overdue = !task.completed && task.due_date && task.due_date < today();
  const meta = [
    task.due_date ? dayLabel(task.due_date) : null,
    task.due_time ? hmLabel(task.due_time) : null,
    task.recurrence !== 'none' ? `Repeats ${task.recurrence}` : null,
  ].filter(Boolean).join(' · ');
  return (
    <>
    {first ? null : <View style={styles.divider} />}
    <Pressable
      onPress={() => router.push({ pathname: '/task', params: { id: String(task.id) } })}
      style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.row,
        (pressed || hovered) && { backgroundColor: pressed ? colors.pressed : colors.hover },
        focusRing(focused),
      ]}
    >
      <Pressable
        hitSlop={10}
        onPress={() => onToggle(task)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.completed }}
        // React Native Web doesn't pass accessibilityState through to the DOM; this does.
        aria-checked={task.completed}
        accessibilityLabel={task.title}
        style={({ focused }: { pressed: boolean; focused?: boolean }) => [styles.check, task.completed && styles.checkOn, focusRing(focused)]}
      >
        {task.completed ? <Feather name="check" size={13} color={colors.onAccent} /> : null}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Body style={task.completed ? styles.doneText : undefined}>{task.title}</Body>
        {/* Overdue is said calmly: firmer type, not an alarm colour. */}
        {meta ? <Caption style={overdue ? styles.overdue : undefined}>{overdue ? `Still open · ${meta}` : meta}</Caption> : null}
      </View>
    </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  // Quick add: the same paper field as the composer: 16px corners, a 1px border.
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: space.lg,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addInput: {
    flex: 1,
    fontFamily: fonts.sans,
    ...type.body,
    color: colors.ink,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  section: { marginTop: space.xl, marginHorizontal: space.lg },
  sectionTitle: { marginBottom: space.sm },
  // Rows sit straight on the page between hairlines: no card.
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  empty: { color: colors.ink2, marginVertical: 14, maxWidth: 520 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 13, borderRadius: 10 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  doneText: { color: colors.ink2, textDecorationLine: 'line-through' },
  overdue: { fontFamily: fonts.sansMedium, color: colors.ink },
  doneToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, marginBottom: space.sm, alignSelf: 'flex-start' },
});
