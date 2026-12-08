import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SheetHeader } from '@/components/SheetHeader';
import { PetAvatar } from '@/components/ScreenHeader';
import { petSubtitle } from '@/lib/pet';
import { DateTimeField, focusRing, GrowingInput, Input, Row, TextButton, Toggle } from '@/components/Form';
import { Notice } from '@/components/Chat';
import { LoadError, SkeletonRows } from '@/components/States';
import Feather from '@expo/vector-icons/Feather';
import { phoneLink } from '@/lib/phone';
import { Body, Caption, Label, Voice } from '@/components/Type';
import { api, defaultServerUrl, getServerUrl, setServerUrl } from '@/lib/api';
import { fromYmd, ymd } from '@/lib/dates';
import { useAuth } from '@/lib/auth';
import { confirmAction, notify } from '@/lib/confirm';
import { ensurePermission, remindersSupported, syncNotifications } from '@/lib/notifications';
import { useData } from '@/lib/store';
import { STAGES, type FosterStage, type Memory, type MemoryCategory, type Pet } from '@/lib/types';
import { colors, fonts, radius, space, type } from '@/theme';

// Empty fields ask for what belongs there ("Add age"), never show example values that could
// pass for her real details.
type Field = { key: keyof Pet; label: string; placeholder: string; contact?: boolean };
const PET_FIELDS: Field[] = [
  { key: 'name', label: 'Name', placeholder: 'Add a name' },
  { key: 'age', label: 'Age', placeholder: 'Add age' },
  { key: 'sex', label: 'Sex', placeholder: 'Add sex' },
  { key: 'coat', label: 'Coat', placeholder: 'Add coat colour' },
  { key: 'weight', label: 'Weight', placeholder: 'Add weight' },
];
// Contact and Vet are read in a hurry (an emergency line), so they wrap in full and offer a call.
const CONTACT_FIELDS: Field[] = [
  { key: 'foster_org', label: 'Rescue', placeholder: 'Add shelter or rescue' },
  { key: 'org_contact', label: 'Contact', placeholder: 'Add coordinator and phone', contact: true },
  { key: 'vet', label: 'Vet', placeholder: 'Add clinic and phone', contact: true },
];

/** Memories shown before "Show all". */
const MEMORY_PREVIEW = 4;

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
  // Read first: the profile opens as an overview, and Edit turns its details into fields.
  const [editing, setEditing] = useState(false);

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
  const text = (k: keyof Pet) => ((value(k) as string | null | undefined) ?? '').trim();

  const save = async () => {
    setSaving(true);
    try {
      if (dirty) setPet(await api.updatePet(draft));
      setDraft({});
      bump(['pet']);
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const cancelEdit = () => {
    setDraft({});
    setEditing(false);
  };

  const shown = pet ? { ...pet, ...draft } : null;
  const details = [text('age'), text('sex'), text('coat')].filter(Boolean).join(' · ');
  const journey = shown && (shown.foster_stage !== 'unknown' || shown.arrival_date) ? petSubtitle(shown) : '';
  const stageLabel = STAGES.find((s) => s.value === value('foster_stage'))?.label;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {editing ? (
        <SheetHeader title="Edit profile" cancelLabel="Cancel" onCancel={cancelEdit} onSave={save} canSave={!saving && dirty} />
      ) : (
        <SheetHeader title="Profile" cancelLabel="Close" onSave={pet ? () => setEditing(true) : undefined} saveLabel="Edit" />
      )}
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

        {/* Who she is: a neutral cat, her name, one line of details, then where you are together. */}
        <View style={styles.hero}>
          <PetAvatar size={64} />
          <View style={{ flex: 1 }}>
            {text('name') ? (
              <Voice style={styles.heroName} numberOfLines={1}>{text('name')}</Voice>
            ) : (
              <Voice style={[styles.heroName, styles.heroNameEmpty]}>Your foster cat</Voice>
            )}
            {details ? <Body style={styles.heroDetails}>{details}</Body> : null}
            {journey ? <Caption style={styles.heroJourney}>{journey}</Caption> : null}
          </View>
        </View>

        {/* 1. Pet information and foster journey */}
        <Block title="About her">
          {editing ? (
            <>
              {PET_FIELDS.map((f) => (
                <Row key={f.key} label={f.label}>
                  <Input value={(value(f.key) as string) ?? ''} onChangeText={(t) => set({ [f.key]: t } as Partial<Pet>)} placeholder={f.placeholder} style={styles.field} />
                </Row>
              ))}
              <Row label="Stage">
                <StageSelect value={value('foster_stage') ?? 'unknown'} onChange={(v) => set({ foster_stage: v })} />
              </Row>
              <Row label="Arrival">
                <View style={styles.inline}>
                  {value('arrival_date') ? (
                    <DateTimeField mode="date" value={fromYmd(value('arrival_date') as string)} onChange={(d) => set({ arrival_date: ymd(d) })} />
                  ) : null}
                  <Toggle value={!!value('arrival_date')} onChange={(on) => set({ arrival_date: on ? ymd(new Date()) : null })} />
                </View>
              </Row>
              <Row label="Notes" stacked last>
                <Input
                  value={(value('notes') as string) ?? ''}
                  onChangeText={(t) => set({ notes: t })}
                  placeholder="Anything else about them"
                  multiline
                  style={[styles.field, styles.notes]}
                />
              </Row>
            </>
          ) : (
            <>
              <Info label="Stage" value={stageLabel} />
              <Info label="Arrival" value={value('arrival_date') ? formatDay(value('arrival_date') as string) : undefined} />
              <Info label="Weight" value={text('weight')} />
              {text('notes') ? <Info label="Notes" value={text('notes')} stacked /> : null}
            </>
          )}
        </Block>

        {/* 2. Memories */}
        <MemorySection memories={memories} onChanged={() => { bump(['memories']); load(); }} onError={setError} />

        {/* 3. Rescue and veterinary contacts: always open, because they are needed in a hurry. */}
        <Block title="Rescue and vet">
          {CONTACT_FIELDS.map((f, i) => {
            const t = text(f.key);
            const call = f.contact ? phoneLink(t) : null;
            const callButton = call ? (
              <Pressable
                onPress={() => Linking.openURL(call)}
                accessibilityRole="button"
                accessibilityLabel={`Call ${f.label === 'Vet' ? 'the vet' : 'your rescue'}`}
                hitSlop={8}
                style={({ hovered, pressed, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.call, (hovered || pressed) && { opacity: 0.6 }, focusRing(focused)]}
              >
                <Feather name="phone" size={14} color={colors.ink} />
                <Caption style={styles.callText}>Call</Caption>
              </Pressable>
            ) : null;
            return editing ? (
              <Row key={f.key} label={f.label} stacked={f.contact} last={i === CONTACT_FIELDS.length - 1}>
                {f.contact ? (
                  <GrowingInput value={(value(f.key) as string) ?? ''} onChangeText={(v) => set({ [f.key]: v } as Partial<Pet>)} placeholder={f.placeholder} style={[styles.field, styles.contactInput]} minHeight={38} />
                ) : (
                  <Input value={(value(f.key) as string) ?? ''} onChangeText={(v) => set({ [f.key]: v } as Partial<Pet>)} placeholder={f.placeholder} style={styles.field} />
                )}
              </Row>
            ) : (
              <Info key={f.key} label={f.label} value={t} stacked={f.contact && !!t}>{callButton}</Info>
            );
          })}
        </Block>

        {/* 4. Account settings */}
        <SettingsSection name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />
        </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** A titled part of the profile: spacing and a heading set it apart, not a box. */
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <Label style={styles.blockTitle}>{title}</Label>
      {children}
    </View>
  );
}

/** A read-only line: label on the left, value on the right (or below, for text read whole). */
function Info({ label, value, stacked, children }: { label: string; value?: string | null; stacked?: boolean; children?: React.ReactNode }) {
  const empty = !value;
  return (
    <View style={[styles.info, stacked && styles.infoStacked]}>
      <Body style={styles.infoLabel}>{label}</Body>
      <View style={stacked ? null : styles.infoValue}>
        <Body style={[styles.infoText, !stacked && { textAlign: 'right' }, empty && styles.infoEmpty]}>{empty ? 'Not added' : value}</Body>
        {children}
      </View>
    </View>
  );
}

/**
 * The foster stage, as one compact row that opens into the five stages. Each stage is a radio
 * button, so the current one is announced as selected.
 */
function StageSelect({ value, onChange }: { value: FosterStage | 'unknown'; onChange: (v: FosterStage) => void }) {
  const [open, setOpen] = useState(false);
  const current = STAGES.find((s) => s.value === value);
  return (
    <View style={styles.stage}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`Foster stage: ${current?.label ?? 'not set'}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.field, styles.stageButton, hovered && { borderColor: colors.ink2 }, focusRing(focused)]}
      >
        <Text style={[styles.stageText, !current && { color: colors.muted }]}>{current?.label ?? 'Choose a stage'}</Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.ink2} />
      </Pressable>
      {open ? (
        <View accessibilityRole="radiogroup" style={styles.stageList}>
          {STAGES.map((s) => {
            const on = s.value === value;
            return (
              <Pressable
                key={s.value}
                onPress={() => { onChange(s.value); setOpen(false); }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                style={({ hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [styles.stageOption, hovered && { backgroundColor: colors.hover }, focusRing(focused)]}
              >
                <Text style={[styles.stageText, on && { fontFamily: fonts.sansMedium }]}>{s.label}</Text>
                {on ? <Feather name="check" size={16} color={colors.ink} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function formatDay(d: string) {
  return fromYmd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function MemorySection({ memories, onChanged, onError }: { memories: Memory[]; onChanged: () => void; onError: (e: string) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  // The rescue's instructions first; then the rest, a few at a time.
  const ordered = [...memories].sort((a, b) => Number(b.category === 'instruction') - Number(a.category === 'instruction'));
  const visible = showAll ? ordered : ordered.slice(0, MEMORY_PREVIEW);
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
    <Block title="Memories">
      {memories.length === 0 ? (
        <Caption style={styles.memoryEmpty}>Nothing yet. As you chat, the things that matter about your cat will collect here.</Caption>
      ) : null}
      {visible.map((m) => (
        <Pressable
          key={m.id}
          accessibilityRole="button"
          accessibilityHint="Edit or forget this memory"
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
            <Body>{m.content}</Body>
          )}
        </Pressable>
      ))}
      {ordered.length > MEMORY_PREVIEW ? (
        <View style={styles.showAll}>
          <TextButton label={showAll ? 'Show fewer' : `Show all ${ordered.length}`} color={colors.ink2} onPress={() => setShowAll((v) => !v)} />
        </View>
      ) : null}
      <View style={styles.memoryAdd}>
        <TextInput
          value={adding}
          onChangeText={setAdding}
          onSubmitEditing={add}
          placeholder="Add something to remember"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          style={[styles.field, styles.memoryAddInput]}
        />
      </View>
    </Block>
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
    <Block title="Account">
      <Row label="Your name">
        <Input value={name} onChangeText={setName} onBlur={saveName} placeholder="Optional" style={styles.field} />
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
          style={{ ...type.secondary }}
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
      {/* Destructive, so it stands apart, and still asks first. */}
      <View style={styles.reset}>
        <TextButton label="Start a fresh conversation" color={colors.danger} onPress={reset} />
        <Caption style={styles.resetHint}>Clears the chat. Her profile and memories stay.</Caption>
      </View>
    </Block>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  state: { marginHorizontal: space.lg, marginTop: space.lg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.lg, marginTop: space.sm },
  heroName: { fontFamily: fonts.voiceBold, ...type.petName },
  heroNameEmpty: { color: colors.ink2 },
  heroDetails: { ...type.bodySm, color: colors.ink, marginTop: 2 },
  heroJourney: { marginTop: 2 },
  // Sections: a heading and space between them; no boxes, no rules.
  block: { marginTop: space.xl, marginHorizontal: space.lg },
  blockTitle: { marginBottom: 4 },
  info: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44, paddingVertical: 8 },
  infoStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 2 },
  infoLabel: { ...type.bodySm, color: colors.ink2, width: 96 },
  infoValue: { flex: 1, alignItems: 'flex-end' },
  infoText: { ...type.bodySm, color: colors.ink },
  infoEmpty: { color: colors.muted },
  // In edit mode, fields look like fields: paper, a 1px border, gentle corners.
  field: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.field,
    paddingHorizontal: 10,
    paddingVertical: 7,
    textAlign: 'left',
    minWidth: 0,
    width: '100%',
    maxWidth: 320,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notes: { maxWidth: '100%', minHeight: 72, textAlignVertical: 'top' },
  stage: { width: '100%', maxWidth: 320 },
  stageButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 38 },
  stageText: { fontFamily: fonts.sans, ...type.bodySm, color: colors.ink },
  stageList: { marginTop: 4, borderWidth: 1, borderColor: colors.border, borderRadius: radius.field, backgroundColor: colors.surface, paddingVertical: 4 },
  stageOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, paddingHorizontal: 10 },
  memoryEmpty: { color: colors.ink2, paddingVertical: 10, ...type.bodySm },
  memory: { paddingVertical: 10 },
  memoryLabel: { fontFamily: fonts.sansMedium, ...type.caption, color: colors.ink2, marginBottom: 2 },
  memoryLabelPinned: { color: colors.ink, marginBottom: 0 },
  pinnedHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  pin: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink },
  memoryInput: { fontFamily: fonts.sans, ...type.body, color: colors.ink, paddingVertical: 4 },
  memoryActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  showAll: { alignItems: 'flex-start', paddingVertical: 6 },
  memoryAdd: { marginTop: space.sm },
  memoryAddInput: { fontFamily: fonts.sans, ...type.bodySm, color: colors.ink, maxWidth: '100%' },
  contactInput: { maxWidth: '100%', lineHeight: 22 },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4, paddingVertical: 4, borderRadius: 4 },
  callText: { fontFamily: fonts.sansMedium, color: colors.ink },
  serverRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.sm },
  reset: { alignItems: 'flex-start', gap: 4, marginTop: space.xl, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  resetHint: { color: colors.ink2 },
});
