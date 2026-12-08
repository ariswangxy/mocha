import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SheetHeader } from '@/components/SheetHeader';
import { Chips, DateTimeField, GrowingInput, Input, Row, Section, TextButton, Toggle } from '@/components/Form';
import { Notice } from '@/components/Chat';
import Feather from '@expo/vector-icons/Feather';
import { phoneLink } from '@/lib/phone';
import { Body, Caption, Serif } from '@/components/Type';
import { api, defaultServerUrl, getServerUrl, setServerUrl } from '@/lib/api';
import { fromYmd, ymd } from '@/lib/dates';
import { useAuth } from '@/lib/auth';
import { confirmAction, notify } from '@/lib/confirm';
import { ensurePermission, remindersSupported, syncNotifications } from '@/lib/notifications';
import { useData } from '@/lib/store';
import { STAGES, type Memory, type MemoryCategory, type Pet } from '@/lib/types';
import { colors, fonts, space } from '@/theme';

// Contact and Vet are read in a hurry (an emergency line), so they wrap in full and offer a call.
const PET_FIELDS: { key: keyof Pet; label: string; placeholder: string; contact?: boolean }[] = [
  { key: 'name', label: 'Name', placeholder: 'Mocha' },
  { key: 'age', label: 'Age', placeholder: 'About 4 months' },
  { key: 'sex', label: 'Sex', placeholder: 'Female' },
  { key: 'coat', label: 'Coat', placeholder: 'Brown tabby' },
  { key: 'weight', label: 'Weight', placeholder: '2.1 kg' },
  { key: 'foster_org', label: 'Rescue', placeholder: 'Shelter or rescue' },
  { key: 'org_contact', label: 'Contact', placeholder: 'Coordinator, emergency line', contact: true },
  { key: 'vet', label: 'Vet', placeholder: 'Clinic and phone', contact: true },
];

const MEMORY_LABEL: Record<MemoryCategory, string> = {
  instruction: 'Rescue / vet instruction',
  health: 'Health',
  diet: 'Diet',
  behavior: 'Behavior',
  preference: 'Preference',
  routine: 'Routine',
  other: 'Note',
};

export default function ProfileSheet() {
  const { versions, bump } = useData();
  const [pet, setPet] = useState<Pet | null>(null);
  const [draft, setDraft] = useState<Partial<Pet>>({});
  const [name, setName] = useState('');
  const [memories, setMemories] = useState<Memory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, m, s] = await Promise.all([api.getPet(), api.listMemories(), api.getSettings()]);
      setPet(p);
      setMemories(m);
      setName(s.caregiver_name);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, versions.memories, versions.pet]);

  const value = <K extends keyof Pet>(k: K): Pet[K] | undefined => (k in draft ? (draft[k] as Pet[K]) : pet?.[k]);
  const set = (patch: Partial<Pet>) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = Object.keys(draft).length > 0;

  const save = async () => {
    setSaving(true);
    try {
      if (dirty) setPet(await api.updatePet(draft));
      setDraft({});
      bump(['pet']);
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title="Profile" cancelLabel={dirty ? 'Cancel' : 'Close'} onSave={dirty ? save : undefined} canSave={!saving} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.xxl }}>
        {error ? <Notice text={error} tone="error" /> : null}

        <Section title="Your foster cat">
          <Row label="Stage">
            <Chips options={STAGES} value={value('foster_stage') ?? 'unknown'} onChange={(v) => set({ foster_stage: v })} />
          </Row>
          <Row label="Arrival">
            <View style={styles.inline}>
              {value('arrival_date') ? (
                <DateTimeField mode="date" value={fromYmd(value('arrival_date') as string)} onChange={(d) => set({ arrival_date: ymd(d) })} />
              ) : null}
              <Toggle value={!!value('arrival_date')} onChange={(on) => set({ arrival_date: on ? ymd(new Date()) : null })} />
            </View>
          </Row>
          {PET_FIELDS.map((f, i) => {
            const text = (value(f.key) as string) ?? '';
            const call = f.contact ? phoneLink(text) : null;
            return (
              <Row key={f.key} label={f.label} last={i === PET_FIELDS.length - 1} stacked={f.contact}>
                {f.contact ? (
                  <GrowingInput
                    value={text}
                    onChangeText={(t) => set({ [f.key]: t } as Partial<Pet>)}
                    placeholder={f.placeholder}
                    style={styles.contactInput}
                  />
                ) : (
                  <Input value={text} onChangeText={(t) => set({ [f.key]: t } as Partial<Pet>)} placeholder={f.placeholder} />
                )}
                {call ? (
                  <Pressable
                    onPress={() => Linking.openURL(call)}
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${f.label === 'Vet' ? 'the vet' : 'your rescue'}`}
                    hitSlop={8}
                    style={({ hovered, pressed }) => [styles.call, (hovered || pressed) && { opacity: 0.6 }]}
                  >
                    <Feather name="phone" size={14} color={colors.ink} />
                    <Caption style={styles.callText}>Call</Caption>
                  </Pressable>
                ) : null}
              </Row>
            );
          })}
          <Input
            value={(value('notes') as string) ?? ''}
            onChangeText={(t) => set({ notes: t })}
            placeholder="Anything else about them"
            multiline
            style={styles.notes}
          />
        </Section>

        <MemorySection memories={memories} onChanged={() => { bump(['memories']); load(); }} onError={setError} />

        <SettingsSection name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />

        <View style={styles.footer}>
          <Serif style={styles.tagline}>Your first foster. You're not alone.</Serif>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function MemorySection({ memories, onChanged, onError }: { memories: Memory[]; onChanged: () => void; onError: (e: string) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [adding, setAdding] = useState('');

  const commit = async (m: Memory) => {
    try {
      if (text.trim() && text.trim() !== m.content) await api.updateMemory(m.id, { content: text.trim() });
      setEditing(null);
      onChanged();
    } catch (e) {
      onError((e as Error).message);
    }
  };

  const remove = (m: Memory) =>
    confirmAction('Forget this?', m.content, 'Forget', async () => {
      try {
        await api.deleteMemory(m.id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setEditing(null);
        onChanged();
      } catch (e) {
        onError((e as Error).message);
      }
    });

  const add = async () => {
    const content = adding.trim();
    if (!content) return;
    try {
      await api.createMemory({ content, category: 'other' });
      setAdding('');
      onChanged();
    } catch (e) {
      onError((e as Error).message);
    }
  };

  return (
    <Section title="Memory">
      {memories.length === 0 ? (
        <Caption style={styles.memoryEmpty}>Nothing yet. As you chat, the things that matter about your cat will collect here.</Caption>
      ) : null}
      {memories.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => { setEditing(m.id); setText(m.content); }}
          onLongPress={() => remove(m)}
          style={styles.memory}
        >
          <Caption style={[styles.memoryLabel, m.category === 'instruction' && { color: colors.focus }]}>{MEMORY_LABEL[m.category]}</Caption>
          {editing === m.id ? (
            <View>
              <TextInput value={text} onChangeText={setText} multiline autoFocus style={styles.memoryInput} />
              <View style={styles.memoryActions}>
                <TextButton label="Forget" color={colors.danger} onPress={() => remove(m)} />
                <TextButton label="Done" onPress={() => commit(m)} />
              </View>
            </View>
          ) : (
            <Body>{m.content}</Body>
          )}
        </Pressable>
      ))}
      <View style={styles.memoryAdd}>
        <TextInput
          value={adding}
          onChangeText={setAdding}
          onSubmitEditing={add}
          placeholder="Add something to remember"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          style={styles.memoryAddInput}
        />
      </View>
    </Section>
  );
}

function SettingsSection({ name, setName, onError, onReset }: {
  name: string;
  setName: (s: string) => void;
  onError: (e: string) => void;
  onReset: () => void;
}) {
  const auth = useAuth();
  // The deployed web app always talks to its own /api; the address is only worth editing on a phone or in development.
  const showServer = Platform.OS !== 'web' || __DEV__;
  const [notifOn, setNotifOn] = useState<boolean | null>(null);
  const [server, setServer] = useState(getServerUrl());
  const [serverStatus, setServerStatus] = useState<string | null>(null);

  useEffect(() => {
    ensurePermission(false).then(setNotifOn);
  }, []);

  const saveName = async () => {
    try {
      await api.updateSettings({ caregiver_name: name.trim() });
    } catch (e) {
      onError((e as Error).message);
    }
  };

  const testServer = async () => {
    const url = await setServerUrl(server === defaultServerUrl() ? null : server);
    setServer(url);
    setServerStatus('Checking…');
    try {
      await api.health();
      setServerStatus('Connected');
    } catch {
      setServerStatus("Can't reach this address");
    }
  };

  const reset = () =>
    confirmAction('Start a fresh conversation?', 'The chat history will be cleared. Your cat’s profile and everything Mocha remembers will stay.', 'Start fresh', async () => {
      try {
        await api.resetChat();
        onReset();
        router.back();
      } catch (e) {
        onError((e as Error).message);
      }
    });

  return (
    <Section title="Settings">
      <Row label="Your name">
        <Input value={name} onChangeText={setName} onBlur={saveName} placeholder="Optional" />
      </Row>
      <Row label="Reminders">
        {!remindersSupported ? (
          <Caption>In the phone app</Caption>
        ) : notifOn ? (
          <Caption>On</Caption>
        ) : (
          <TextButton
            label="Turn on"
            onPress={async () => {
              const ok = await ensurePermission(true);
              setNotifOn(ok);
              if (ok) syncNotifications();
              else notify('Reminders are off', 'You can allow notifications for Expo Go (or Mocha) in iOS Settings.');
            }}
          />
        )}
      </Row>
      {showServer ? (
      <>
      <Row label="Server" last>
        <Input
          value={server}
          onChangeText={setServer}
          onSubmitEditing={testServer}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={{ fontSize: 14 }}
        />
      </Row>
      <View style={styles.serverRow}>
        <Caption style={{ color: colors.ink2 }}>{serverStatus ?? ''}</Caption>
        <TextButton label="Test connection" onPress={testServer} />
      </View>
      </>
      ) : null}
      <Row label="Account" last>
        {auth.state.status === 'signedIn' && auth.state.demo ? (
          <View style={styles.inline}>
            <Caption>Demo</Caption>
            <TextButton label="Exit demo" color={colors.ink2} onPress={() => confirmAction('Leave the demo?', 'This demo account and its data are deleted within a day.', 'Exit demo', () => void auth.signOut())} />
          </View>
        ) : (
          <View style={styles.inline}>
            <Caption>{auth.state.status === 'signedIn' ? auth.state.username : ''}</Caption>
            <TextButton label="Sign out" color={colors.ink2} onPress={() => confirmAction('Sign out of Mocha?', undefined, 'Sign out', () => void auth.signOut())} />
          </View>
        )}
      </Row>
      <View style={styles.reset}>
        <TextButton label="Start a fresh conversation" color={colors.danger} onPress={reset} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notes: { textAlign: 'left', marginHorizontal: space.lg, marginTop: space.sm, minHeight: 60, textAlignVertical: 'top' },
  memoryEmpty: { marginHorizontal: space.lg, color: colors.ink2 },
  memory: { marginHorizontal: space.lg, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  memoryLabel: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink2, marginBottom: 2 },
  memoryInput: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink, paddingVertical: 4 },
  memoryActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  memoryAdd: { marginHorizontal: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  memoryAddInput: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 12 },
  contactInput: { textAlign: 'left', minWidth: 0, lineHeight: 22 },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4, paddingVertical: 4 },
  callText: { fontFamily: fonts.sansMedium, color: colors.ink },
  serverRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: space.lg, marginTop: space.sm },
  reset: { alignItems: 'center', marginTop: space.xl },
  footer: { alignItems: 'center', marginTop: space.xxl },
  tagline: { fontFamily: fonts.displayItalic, color: colors.ink2, fontSize: 16 },
});

