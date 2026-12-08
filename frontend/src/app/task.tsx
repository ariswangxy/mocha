import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SheetHeader } from '@/components/SheetHeader';
import { Chips, DateTimeField, Input, Row, Section, TextButton, Toggle } from '@/components/Form';
import { Notice } from '@/components/Chat';
import { Caption } from '@/components/Type';
import { remindersSupported } from '@/lib/notifications';
import { api } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { fromHm, fromYmd, hm, RECURRENCES, ymd } from '@/lib/dates';
import { useData } from '@/lib/store';
import type { Recurrence } from '@/lib/types';
import { colors, fonts, space } from '@/theme';

function nineAm() {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  return d;
}

export default function TaskSheet() {
  const params = useLocalSearchParams<{ id?: string; title?: string }>();
  const editing = !!params.id;
  const { bump } = useData();
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(params.title ?? '');
  const [hasDate, setHasDate] = useState(false);
  const [dueDate, setDueDate] = useState(new Date());
  const [hasTime, setHasTime] = useState(false);
  const [dueTime, setDueTime] = useState(nineAm);
  const [recurrence, setRecurrence] = useState<Recurrence>('none');
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!editing) return;
    api.getTask(Number(params.id))
      .then((t) => {
        setTitle(t.title);
        setHasDate(!!t.due_date);
        if (t.due_date) setDueDate(fromYmd(t.due_date));
        setHasTime(!!t.due_time);
        if (t.due_time) setDueTime(fromHm(t.due_time));
        setRecurrence(t.recurrence);
        setNotes(t.notes);
        setCompleted(t.completed);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [editing, params.id]);

  const save = async () => {
    setSaving(true);
    const body = {
      title: title.trim(),
      notes: notes.trim(),
      due_date: hasDate ? ymd(dueDate) : null,
      due_time: hasDate && hasTime ? hm(dueTime) : null,
      recurrence: hasDate ? recurrence : 'none',
    } as const;
    try {
      if (editing) await api.updateTask(Number(params.id), body);
      else await api.createTask(body);
      bump(['tasks']);
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const remove = () => {
    confirmAction('Delete this task?', undefined, 'Delete', async () => {
      try {
        await api.deleteTask(Number(params.id));
        bump(['tasks']);
        router.back();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title={editing ? (completed ? 'Completed task' : 'Task') : 'New task'} onSave={save} canSave={!!title.trim() && !saving && !loading} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.xxl }}>
        {error ? <Notice text={error} tone="error" /> : null}
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Buy litter, prep the safe room…"
          placeholderTextColor={colors.muted}
          style={styles.title}
          autoFocus={!editing && !params.title}
        />
        <Section>
          <Row label="Due date" last={!hasDate}>
            <View style={styles.inline}>
              {hasDate ? <DateTimeField mode="date" value={dueDate} onChange={setDueDate} /> : null}
              <Toggle value={hasDate} onChange={setHasDate} />
            </View>
          </Row>
          {hasDate ? (
            <>
              <Row label="Time">
                <View style={styles.inline}>
                  {hasTime ? <DateTimeField mode="time" value={dueTime} onChange={setDueTime} /> : null}
                  <Toggle value={hasTime} onChange={setHasTime} />
                </View>
              </Row>
              <Row label="Repeat" last>
                <Chips options={RECURRENCES} value={recurrence} onChange={setRecurrence} />
              </Row>
            </>
          ) : null}
        </Section>
        {hasDate && hasTime ? (
          <Caption style={styles.hint}>
            {remindersSupported ? "You'll get a reminder at this time." : 'Reminders arrive on your phone, in the Mocha app.'}
          </Caption>
        ) : null}
        <Section title="Notes">
          <Input value={notes} onChangeText={setNotes} placeholder="Details" multiline style={styles.notes} />
        </Section>
        {editing ? (
          <View style={styles.delete}>
            <TextButton label="Delete task" color={colors.danger} onPress={remove} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: colors.ink, marginHorizontal: space.lg, paddingVertical: space.sm, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hint: { marginHorizontal: space.lg, marginTop: space.sm, color: colors.ink2 },
  notes: { textAlign: 'left', paddingVertical: 12, minHeight: 90, textAlignVertical: 'top', lineHeight: 22 },
  delete: { alignItems: 'flex-start', marginTop: space.lg, marginHorizontal: space.lg },
});
