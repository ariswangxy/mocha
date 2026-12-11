import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PageColumn, pageBand, SheetHeader } from '@/components/ScreenHeader';
import { useWide } from '@/lib/useWide';
import { Choice, DateTimeField, Row, Section, TextButton, TitleField, Toggle } from '@/components/Form';
import { Reveal } from '@/components/Motion';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { Notice } from '@/components/Chat';
import { remindersSupported } from '@/lib/notifications';
import { api } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { fromHm, fromYmd, hm, RECURRENCES, ymd } from '@/lib/dates';
import { useData } from '@/lib/store';
import type { Recurrence } from '@/lib/types';
import { space } from '@/theme';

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

  // Desktop: an editor is a page like any other, its body at a readable width (see PageFit).
  const wide = useWide();

  return (
    <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title={editing ? (completed ? 'Completed task' : 'Task') : 'New task'} onSave={save} canSave={!!title.trim() && !saving && !loading} />
      <ScrollView keyboardShouldPersistTaps="handled" style={wide ? pageBand.scroll : undefined} contentContainerStyle={{ paddingBottom: space.xxl }}>
        <PageColumn fit="reading">
          {error ? <Notice text={error} tone="error" /> : null}
          <TitleField value={title} onChangeText={setTitle} placeholder="Buy litter, prep the safe room…" autoFocus={!editing && !params.title} label="Task" />
          <Section>
            <Row label="Due date" last={!hasDate}>
              <View className="flex-row items-center gap-2.5">
                {hasDate ? <DateTimeField mode="date" value={dueDate} onChange={setDueDate} /> : null}
                <Toggle value={hasDate} onChange={setHasDate} label="Due date" />
              </View>
            </Row>
            <Reveal show={hasDate} animate={!loading}>
                <Row label="Time">
                  <View className="flex-row items-center gap-2.5">
                    {hasTime ? <DateTimeField mode="time" value={dueTime} onChange={setDueTime} /> : null}
                    <Toggle value={hasTime} onChange={setHasTime} label="Time" />
                  </View>
                </Row>
                <Row label="Repeat" last>
                  <Choice label="Repeat" options={RECURRENCES} value={recurrence} onChange={setRecurrence} />
                </Row>
            </Reveal>
          </Section>
          <Reveal show={hasDate && hasTime} animate={!loading}>
            <Text className="text-meta text-ink-2 mx-6 mt-2">
              {remindersSupported ? "You'll get a reminder at this time." : 'Reminders arrive on your phone, in the Mocha app.'}
            </Text>
          </Reveal>
          <Section title="Notes" plain>
            <Textarea value={notes} onChangeText={setNotes} placeholder="Details" accessibilityLabel="Notes" />
          </Section>
          {editing ? (
            <View className="mx-6 mt-6 items-start">
              <TextButton label="Delete task" tone="danger" onPress={remove} />
            </View>
          ) : null}
        </PageColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
