import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SheetHeader } from '@/components/SheetHeader';
import { PetAvatar } from '@/components/ScreenHeader';
import { petSubtitle } from '@/lib/pet';
import { Chips, DateTimeField, GrowingInput, Input, Row, Section, TextButton, Toggle } from '@/components/Form';
import { Notice } from '@/components/Chat';
import { LoadError, SkeletonRows } from '@/components/States';
import Feather from '@expo/vector-icons/Feather';
import { phoneLink } from '@/lib/phone';
import { Body, Caption, Voice } from '@/components/Type';
import { api, defaultServerUrl, getServerUrl, setServerUrl } from '@/lib/api';
import { fromYmd, ymd } from '@/lib/dates';
import { useAuth } from '@/lib/auth';
import { confirmAction, notify } from '@/lib/confirm';
import { ensurePermission, remindersSupported, syncNotifications } from '@/lib/notifications';
import { useData } from '@/lib/store';
import { STAGES, type Memory, type MemoryCategory, type Pet } from '@/lib/types';
import { colors, fonts, space } from '@/theme';

// Contact and Vet are read in a hurry (an emergency line), so they wrap in full and offer a call.
// Empty fields ask for what belongs there ("Add age"), never show example values that could
// pass for her real details.
const PET_FIELDS: { key: keyof Pet; label: string; placeholder: string; contact?: boolean }[] = [
  { key: 'name', label: 'Name', placeholder: 'Add a name' },
  { key: 'age', label: 'Age', placeholder: 'Add age' },
  { key: 'sex', label: 'Sex', placeholder: 'Add sex' },
  { key: 'coat', label: 'Coat', placeholder: 'Add coat colour' },
  { key: 'weight', label: 'Weight', placeholder: 'Add weight' },
  { key: 'foster_org', label: 'Rescue', placeholder: 'Add shelter or rescue' },
  { key: 'org_contact', label: 'Contact', placeholder: 'Add coordinator and phone', contact: true },
  { key: 'vet', label: 'Vet', placeholder: 'Add clinic and phone', contact: true },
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
  const [error, setError] = useState<string | null>(null); // a save or edit that failed
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, m, s] = await Promise.all([api.getPet(), api.listMemories(), api.getSettings()]);
      setPet(p);
      setMemories(m);
      setName(s.caregiver_name);
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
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

        {/* Until her record has loaded there is nothing to edit: a form of placeholders here
            could be saved over the real profile. */}
        {!pet ? (
          loadError ? (
            <View style={styles.state}>
              <LoadError title="Couldn't load the profile" message={loadError} onRetry={load} inset={0} />
            </View>
          ) : (
            <View style={styles.state}>
              <SkeletonRows count={6} inset={0} />
            </View>
          )
        ) : (
        <>
        {loadError ? <Notice text={`Couldn't refresh the profile. ${loadError}`} tone="error" /> : null}

        {pet && value('name') ? (
          <View style={styles.hero}>
            <PetAvatar size={64} coat={(value('coat') as string) ?? undefined} />
            <View style={{ flex: 1 }}>
              <Voice style={styles.heroName} numberOfLines={1}>{value('name') as string}</Voice>
              <Caption style={styles.heroSub}>{petSubtitle({ ...pet, ...draft })}</Caption>
            </View>
          </View>
        ) : null}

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
              <Row key={f.key} label={f.label} stacked={f.contact}>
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

        </>
        )}

        <View style={styles.footer}>
          <Voice style={styles.tagline}>Your first foster. You’re not alone.</Voice>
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
          {m.category === 'instruction' ? (
            <View style={styles.pinnedHead}>
              <View style={styles.pin} />
              <Caption style={[styles.memoryLabel, styles.memoryLabelPinned]}>{MEMORY_LABEL[m.category]}</Caption>
            </View>
          ) : (
            <Caption style={styles.memoryLabel}>{MEMORY_LABEL[m.category]}</Caption>
          )}
          {editing === m.id ? (
            <View>
              <TextInput value={text} onChangeText={setText} multiline autoFocus style={styles.memoryInput} />
              <View style={styles.memoryActions}>
                <TextButton label="Forget" color={colors.danger} onPress={() => remove(m)} />
                <TextButton label="Done" onPress={() => commit(m)} />
              </View>
            </View>
          ) : (
            <Body style={m.category === 'instruction' ? styles.pinnedText : null}>{m.content}</Body>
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
  state: { marginHorizontal: space.lg, marginTop: space.lg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.lg, marginTop: space.md },
  heroName: { fontFamily: fonts.voiceBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  heroSub: { fontSize: 14, lineHeight: 20, marginTop: 2 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notes: { textAlign: 'left', marginTop: space.sm, marginBottom: space.sm, minHeight: 60, textAlignVertical: 'top' },
  memoryEmpty: { color: colors.ink2, paddingVertical: 14, fontSize: 14, lineHeight: 20 },
  memory: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  memoryLabel: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16, color: colors.ink2, marginBottom: 2 },
  memoryLabelPinned: { fontFamily: fonts.sansBold, color: colors.ink, marginBottom: 0 },
  pinnedHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  pin: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink, boxShadow: 'inset 0px -1.5px 0px 0px rgba(0, 0, 0, 0.18)' },
  pinnedText: { fontFamily: fonts.voice },
  memoryInput: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink, paddingVertical: 4 },
  memoryActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  memoryAdd: {},
  memoryAddInput: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 12 },
  contactInput: { textAlign: 'left', minWidth: 0, lineHeight: 22 },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4, paddingVertical: 4 },
  callText: { fontFamily: fonts.sansMedium, color: colors.ink },
  serverRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.sm },
  reset: { alignItems: 'flex-start', paddingVertical: space.md },
  footer: { alignItems: 'center', marginTop: space.xxl },
  tagline: { color: colors.ink2, fontSize: 16, lineHeight: 24 },
});

