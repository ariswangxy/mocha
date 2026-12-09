import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PageColumn, pageBand, SheetHeader } from '@/components/ScreenHeader';
import { useWide } from '@/lib/useWide';
import { Chips, Choice, DateTimeField, Row, Section, TextButton, TitleField, Toggle } from '@/components/Form';
import { Reveal } from '@/components/Motion';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { Notice } from '@/components/Chat';
import { remindersSupported } from '@/lib/notifications';
import { api } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { fromYmd, fromYmdhm, RECURRENCES, REMINDERS, ymd, ymdhm } from '@/lib/dates';
import { useData } from '@/lib/store';
import type { EventCategory, Recurrence } from '@/lib/types';
import { categoryLabel, space } from '@/theme';

const CATEGORIES = (Object.keys(categoryLabel) as EventCategory[]).map((value) => ({ value, label: categoryLabel[value] }));

function defaultStart(date?: string) {
  const d = date ? fromYmd(date) : new Date();
  d.setHours(9, 0, 0, 0);
  return d;
}

export default function EventSheet() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>();
  const editing = !!id;
  const { bump } = useData();
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [start, setStart] = useState(() => defaultStart(date));
  const [allDay, setAllDay] = useState(false);
  const [category, setCategory] = useState<EventCategory>('care');
  const [recurrence, setRecurrence] = useState<Recurrence>('none');
  const [hasUntil, setHasUntil] = useState(false);
  const [until, setUntil] = useState(() => defaultStart(date));
  const [reminder, setReminder] = useState<number | null>(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!editing) return;
    api.getEvent(Number(id))
      .then((e) => {
        setTitle(e.title);
        setStart(fromYmdhm(e.start));
        setAllDay(e.all_day);
        setCategory(e.category);
        setRecurrence(e.recurrence);
        setHasUntil(!!e.recurrence_until);
        if (e.recurrence_until) setUntil(fromYmd(e.recurrence_until));
        setReminder(e.reminder_minutes);
        setNotes(e.notes);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [editing, id]);

  const save = async () => {
    setSaving(true);
    const s = new Date(start);
    if (allDay) s.setHours(0, 0, 0, 0);
    const body = {
      title: title.trim(),
      start: ymdhm(s),
      all_day: allDay,
      category,
      recurrence,
      recurrence_until: recurrence !== 'none' && hasUntil ? ymd(until) : null,
      reminder_minutes: reminder,
      notes: notes.trim(),
    };
    try {
      if (editing) await api.updateEvent(Number(id), body);
      else await api.createEvent(body);
      bump(['events']);
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const remove = () => {
    confirmAction('Delete this event?', recurrence !== 'none' ? 'All repeats of it will be removed.' : undefined, 'Delete', async () => {
      try {
        await api.deleteEvent(Number(id));
        bump(['events']);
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
      <SheetHeader title={editing ? 'Event' : 'New event'} onSave={save} canSave={!!title.trim() && !saving && !loading} />
      <ScrollView keyboardShouldPersistTaps="handled" style={wide ? pageBand.scroll : undefined} contentContainerStyle={{ paddingBottom: space.xxl }}>
        <PageColumn fit="reading">
          {error ? <Notice text={error} tone="error" /> : null}
          <TitleField value={title} onChangeText={setTitle} placeholder="Vet check-up, medication…" autoFocus={!editing} label="Event" />
          <Section>
            <Row label="Type">
              <Choice label="Type" options={CATEGORIES} value={category} onChange={setCategory} />
            </Row>
            <Row label="All day">
              <Toggle value={allDay} onChange={setAllDay} label="All day" />
            </Row>
            <Row label="Date">
              <DateTimeField mode="date" value={start} onChange={(d) => setStart((s) => { const n = new Date(d); n.setHours(s.getHours(), s.getMinutes()); return n; })} />
            </Row>
            <Reveal show={!allDay} animate={!loading}>
              <Row label="Time">
                <DateTimeField mode="time" value={start} onChange={(d) => setStart((s) => { const n = new Date(s); n.setHours(d.getHours(), d.getMinutes()); return n; })} />
              </Row>
            </Reveal>
            <Row label="Repeat">
              <Choice label="Repeat" options={RECURRENCES} value={recurrence} onChange={setRecurrence} />
            </Row>
            <Reveal show={recurrence !== 'none'} animate={!loading}>
              <Row label="Ends">
                <View className="flex-row flex-wrap items-center justify-end gap-2">
                  {hasUntil ? <DateTimeField mode="date" value={until} onChange={setUntil} /> : null}
                  <Chips options={[{ value: 'never', label: 'Never' }, { value: 'on', label: 'On date' }] as const} value={hasUntil ? 'on' : 'never'} onChange={(v) => setHasUntil(v === 'on')} />
                </View>
              </Row>
            </Reveal>
            <Row label="Remind" last>
              <Choice label="Remind" options={REMINDERS} value={reminder} onChange={setReminder} />
            </Row>
          </Section>
          {/* The web can't notify; the setting still applies on the phone app, so say where it lands. */}
          {!remindersSupported && reminder !== null ? (
            <Text className="text-meta text-ink-2 mx-6 mt-2">Reminders arrive on your phone, in the Mocha app.</Text>
          ) : null}
          <Section title="Notes" plain>
            <Textarea value={notes} onChangeText={setNotes} placeholder="Dose, instructions, what to bring…" accessibilityLabel="Notes" />
          </Section>
          {editing ? (
            <View className="mx-6 mt-6 items-start">
              <TextButton label="Delete event" tone="danger" onPress={remove} />
            </View>
          ) : null}
        </PageColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
