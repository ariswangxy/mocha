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
import { fromYmd, fromYmdhm, RECURRENCES, REMINDERS, ymd, ymdhm } from '@/lib/dates';
import { useData } from '@/lib/store';
import type { EventCategory, Recurrence } from '@/lib/types';
import { categoryLabel, colors, fonts, space } from '@/theme';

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

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title={editing ? 'Event' : 'New event'} onSave={save} canSave={!!title.trim() && !saving && !loading} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.xxl }}>
        {error ? <Notice text={error} tone="error" /> : null}
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Vet check-up, medication…"
          placeholderTextColor={colors.muted}
          style={styles.title}
          autoFocus={!editing}
        />
        <Section>
          <Row label="Type">
            <Chips options={CATEGORIES} value={category} onChange={setCategory} />
          </Row>
          <Row label="All day">
            <Toggle value={allDay} onChange={setAllDay} />
          </Row>
          <Row label="Date">
            <DateTimeField mode="date" value={start} onChange={(d) => setStart((s) => { const n = new Date(d); n.setHours(s.getHours(), s.getMinutes()); return n; })} />
          </Row>
          {!allDay ? (
            <Row label="Time">
              <DateTimeField mode="time" value={start} onChange={(d) => setStart((s) => { const n = new Date(s); n.setHours(d.getHours(), d.getMinutes()); return n; })} />
            </Row>
          ) : null}
          <Row label="Repeat">
            <Chips options={RECURRENCES} value={recurrence} onChange={setRecurrence} />
          </Row>
          {recurrence !== 'none' ? (
            <Row label="Ends">
              <View style={styles.inline}>
                {hasUntil ? <DateTimeField mode="date" value={until} onChange={setUntil} /> : null}
                <Chips options={[{ value: 'never', label: 'Never' }, { value: 'on', label: 'On date' }] as const} value={hasUntil ? 'on' : 'never'} onChange={(v) => setHasUntil(v === 'on')} />
              </View>
            </Row>
          ) : null}
          <Row label="Remind" last>
            <Chips options={REMINDERS} value={reminder} onChange={setReminder} />
          </Row>
        </Section>
        {/* The web can't notify; the setting still applies on the phone app, so say where it lands. */}
        {!remindersSupported && reminder !== null ? (
          <Caption style={styles.hint}>Reminders arrive on your phone, in the Mocha app.</Caption>
        ) : null}
        <Section title="Notes">
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Dose, instructions, what to bring…"
            multiline
            style={styles.notes}
          />
        </Section>
        {editing ? (
          <View style={styles.delete}>
            <TextButton label="Delete event" color={colors.danger} onPress={remove} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: colors.ink, marginHorizontal: space.lg, paddingVertical: space.sm, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' },
  notes: { textAlign: 'left', paddingVertical: 12, minHeight: 90, textAlignVertical: 'top', lineHeight: 22 },
  hint: { marginHorizontal: space.lg, marginTop: space.sm, color: colors.ink2 },
  delete: { alignItems: 'flex-start', marginTop: space.lg, marginHorizontal: space.lg },
});
