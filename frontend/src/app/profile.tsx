import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SheetHeader } from '@/components/ScreenHeader';
import { PetAvatar } from '@/components/PetAvatar';
import { MochaCat } from '@/components/MochaCat';
import { petSubtitle } from '@/lib/pet';
import { DateTimeField, GrowingInput, Row, Section, TextButton, Toggle } from '@/components/Form';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn, fieldFocusRing, focusRing } from '@/lib/utils';
import { Phone } from 'lucide-react-native';
import { Notice } from '@/components/Chat';
import { LoadError, SkeletonRows } from '@/components/States';
import { phoneLink } from '@/lib/phone';
import { api, defaultServerUrl, getServerUrl, setServerUrl } from '@/lib/api';
import { fromYmd, ymd } from '@/lib/dates';
import { useAuth } from '@/lib/auth';
import { confirmAction, notify } from '@/lib/confirm';
import { ensurePermission, remindersSupported, syncNotifications } from '@/lib/notifications';
import { useData } from '@/lib/store';
import { STAGES, type FosterStage, type Memory, type MemoryCategory, type Pet } from '@/lib/types';
import { space } from '@/theme';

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
    <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
          <View className="mx-6 mt-6">
            {loadError ? (
              <LoadError title="Couldn't load the profile" message={loadError} onRetry={load} inset={0} />
            ) : (
              <View className="gap-6" accessibilityLabel="Loading">
                <View className="flex-row items-center gap-4">
                  <Skeleton className="size-14 rounded-full" />
                  <View className="flex-1 gap-2">
                    <Skeleton className="h-5 w-2/5 rounded-full" />
                    <Skeleton className="h-3 w-3/5 rounded-full" />
                  </View>
                </View>
                <SkeletonRows count={4} inset={0} />
              </View>
            )}
          </View>
        ) : (
        <>
        {loadError ? <Notice text={`Couldn't refresh the profile. ${loadError}`} tone="error" /> : null}

        {/* Who she is, compact: her avatar, her name, one line of details, where you are together. */}
        <View className="mx-6 mt-2 flex-row items-center gap-4">
          <PetAvatar size={64} />
          <View className="min-w-0 flex-1">
            <Text className={cn('font-voice-semibold text-pet-name', !text('name') && 'text-ink-2')} numberOfLines={1}>
              {text('name') || 'Your foster cat'}
            </Text>
            {details ? <Text className="text-body-sm">{details}</Text> : null}
            {journey ? <Text className="text-meta text-ink-2">{journey}</Text> : null}
          </View>
        </View>

        {/* 1. Pet information and foster journey */}
        <Section title={text('name') ? `About ${text('name')}` : 'About your cat'}>
          {editing ? (
            <>
              {PET_FIELDS.map((f) => (
                <Row key={f.key} label={f.label}>
                  <Field value={(value(f.key) as string) ?? ''} onChangeText={(t) => set({ [f.key]: t } as Partial<Pet>)} placeholder={f.placeholder} label={f.label} />
                </Row>
              ))}
              <Row label="Stage">
                <StageSelect value={value('foster_stage') ?? 'unknown'} onChange={(v) => set({ foster_stage: v })} />
              </Row>
              <Row label="Arrival">
                <View className="flex-row items-center gap-2.5">
                  {value('arrival_date') ? (
                    <DateTimeField mode="date" value={fromYmd(value('arrival_date') as string)} onChange={(d) => set({ arrival_date: ymd(d) })} />
                  ) : null}
                  <Toggle value={!!value('arrival_date')} onChange={(on) => set({ arrival_date: on ? ymd(new Date()) : null })} label="Arrival date" />
                </View>
              </Row>
              <Row label="Notes" stacked last>
                <Textarea value={(value('notes') as string) ?? ''} onChangeText={(t) => set({ notes: t })} placeholder="Anything else about them" accessibilityLabel="Notes" />
              </Row>
            </>
          ) : (
            <>
              <Info label="Stage" value={stageLabel} />
              <Info label="Arrival" value={value('arrival_date') ? formatDay(value('arrival_date') as string) : undefined} />
              <Info label="Weight" value={text('weight')} last={!text('notes')} />
              {text('notes') ? <Info label="Notes" value={text('notes')} stacked last /> : null}
            </>
          )}
        </Section>

        {/* 2. Memories */}
        <MemorySection memories={memories} onChanged={() => { bump(['memories']); load(); }} onError={setError} />

        {/* 3. Rescue and veterinary contacts: always open, because they are needed in a hurry. */}
        <Section title="Rescue and vet">
          {CONTACT_FIELDS.map((f, i) => {
            const t = text(f.key);
            const call = f.contact ? phoneLink(t) : null;
            const last = i === CONTACT_FIELDS.length - 1;
            const callButton = call ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 gap-1.5 self-start pl-3"
                onPress={() => Linking.openURL(call)}
                accessibilityLabel={`Call ${f.label === 'Vet' ? 'the vet' : 'your rescue'}`}
              >
                <Icon as={Phone} size={14} />
                <Text>Call</Text>
              </Button>
            ) : null;
            return editing ? (
              <Row key={f.key} label={f.label} stacked={f.contact} last={last}>
                {f.contact ? (
                  <GrowingInput
                    value={(value(f.key) as string) ?? ''}
                    onChangeText={(v) => set({ [f.key]: v } as Partial<Pet>)}
                    placeholder={f.placeholder}
                    accessibilityLabel={f.label}
                    minHeight={44}
                    className={cn('bg-card border-input text-foreground font-sans text-body rounded-md border px-3.5 py-2.5', fieldFocusRing)}
                  />
                ) : (
                  <Field value={(value(f.key) as string) ?? ''} onChangeText={(v) => set({ [f.key]: v } as Partial<Pet>)} placeholder={f.placeholder} label={f.label} />
                )}
              </Row>
            ) : (
              <Info key={f.key} label={f.label} value={t} stacked={f.contact && !!t} last={last}>{callButton}</Info>
            );
          })}
        </Section>

        {/* 4. Account settings */}
        <SettingsSection name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />
        </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** An editable value in a profile row: the registry Input, up to 320px wide. */
function Field({ label, ...props }: React.ComponentProps<typeof Input> & { label: string }) {
  return <Input accessibilityLabel={label} {...props} className="w-full max-w-[320px]" />;
}

/** A read-only line: label on the left, value on the right (or below, for text read whole). */
function Info({ label, value, stacked, last, children }: { label: string; value?: string | null; stacked?: boolean; last?: boolean; children?: React.ReactNode }) {
  const empty = !value;
  return (
    <View className={cn('min-h-12 py-3', stacked ? 'gap-1' : 'flex-row items-center gap-4', !last && 'border-hairline border-b')}>
      <Text className={cn('text-body-sm text-ink-2', !stacked && 'w-24')}>{label}</Text>
      <View className={stacked ? undefined : 'flex-1 items-end'}>
        <Text className={cn('text-body-sm', !stacked && 'text-right', empty && 'text-placeholder')}>{empty ? 'Not added' : value}</Text>
        {children}
      </View>
    </View>
  );
}

/** The foster stage: the registry Select, with the five stages as options. */
function StageSelect({ value, onChange }: { value: FosterStage | 'unknown'; onChange: (v: FosterStage) => void }) {
  const current = STAGES.find((s) => s.value === value);
  return (
    <Select
      value={current ? { value: current.value, label: current.label } : undefined}
      onValueChange={(o) => o && onChange(o.value as FosterStage)}
    >
      <SelectTrigger className="w-full max-w-[320px]" accessibilityLabel={`Foster stage: ${current?.label ?? 'not set'}`}>
        <SelectValue placeholder="Choose a stage" />
      </SelectTrigger>
      <SelectContent className="w-[240px]">
        {STAGES.map((s) => (
          <SelectItem key={s.value} value={s.value} label={s.label}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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
    <Section title="Memories">
      {memories.length === 0 ? (
        <View className="my-3 flex-row items-center gap-3">
          <MochaCat size={44} crop="head" mood="listen" still />
          <Text className="text-body-sm text-ink-2 flex-1">Nothing yet. As you chat, what matters about your cat collects here.</Text>
        </View>
      ) : null}
      {visible.map((m, i) => {
        const open = editing === m.id;
        const label =
          m.category === 'instruction' ? (
            <View className="mb-1 flex-row items-center gap-1.5">
              <View className="bg-ink size-1.5 rounded-full" />
              <Text className="text-caption font-medium">{MEMORY_LABEL[m.category]}</Text>
            </View>
          ) : (
            <Text className="text-caption text-ink-2 mb-0.5 font-medium">{MEMORY_LABEL[m.category]}</Text>
          );
        return open ? (
          <View key={m.id} className={cn('py-3', i > 0 && 'border-hairline border-t')}>
            {label}
            <Textarea value={text} onChangeText={setText} autoFocus accessibilityLabel="Memory" className="mt-1" />
            <View className="mt-2 flex-row items-center justify-between">
              <TextButton label="Forget" tone="danger" onPress={() => remove(m)} />
              <Button size="sm" onPress={() => commit(m)}>
                <Text>Done</Text>
              </Button>
            </View>
          </View>
        ) : (
          <View key={m.id} className={i > 0 ? 'border-hairline border-t' : undefined}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Edit or forget this memory"
            onPress={() => { setEditing(m.id); setText(m.content); }}
            onLongPress={() => remove(m)}
            className={cn(
              '-mx-2.5 rounded-lg px-2.5 py-3 active:bg-pressed',
              Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
              focusRing
            )}
          >
            {label}
            <Text className="text-body-sm">{m.content}</Text>
          </Pressable>
          </View>
        );
      })}
      {ordered.length > MEMORY_PREVIEW ? (
        <View className="border-hairline items-start border-t py-1">
          <TextButton label={showAll ? 'Show fewer' : `Show all ${ordered.length}`} tone="quiet" onPress={() => setShowAll((v) => !v)} />
        </View>
      ) : null}
      <View className={cn('py-3', memories.length > 0 && 'border-hairline border-t')}>
        <Input
          value={adding}
          onChangeText={setAdding}
          onSubmitEditing={add}
          placeholder="Add something to remember"
          returnKeyType="done"
          accessibilityLabel="Add something to remember"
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
    <Section title="Account">
      <Row label="Your name">
        <Field value={name} onChangeText={setName} onBlur={saveName} placeholder="Optional" label="Your name" />
      </Row>
      <Row label="Reminders">
        {!remindersSupported ? (
          <Text className="text-meta text-ink-2">In the phone app</Text>
        ) : notifOn ? (
          <Text className="text-meta text-ink-2">On</Text>
        ) : (
          <TextButton
            label="Turn on"
            onPress={async () => {
              const ok = await ensurePermission(true);
              setNotifOn(ok);
              if (ok) syncNotifications();
              else notify('Reminders are off', 'To get them, allow notifications for Mocha in your phone’s Settings.');
            }}
          />
        )}
      </Row>
      {showServer ? (
        <Row label="Server" stacked>
          <View className="flex-row items-center gap-2">
            <Input
              value={server}
              onChangeText={setServer}
              onSubmitEditing={testServer}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel="Server address"
              className="text-meta flex-1"
            />
            <Button variant="outline" size="sm" onPress={testServer}>
              <Text>Test</Text>
            </Button>
          </View>
          {serverStatus ? <Text className="text-meta text-ink-2" accessibilityLiveRegion="polite">{serverStatus}</Text> : null}
        </Row>
      ) : null}
      <Row label="Account" last>
        {auth.state.status === 'signedIn' && auth.state.demo ? (
          <View className="flex-row items-center gap-3">
            <Text className="text-meta text-ink-2">Demo</Text>
            <TextButton label="Exit demo" tone="quiet" onPress={() => confirmAction('Leave the demo?', 'This demo account and its data are deleted within a day.', 'Exit demo', () => void auth.signOut(), { destructive: false })} />
          </View>
        ) : (
          <View className="flex-row items-center gap-3">
            <Text className="text-meta text-ink-2">{auth.state.status === 'signedIn' ? auth.state.username : ''}</Text>
            <TextButton label="Sign out" tone="quiet" onPress={() => confirmAction('Sign out of Mocha?', undefined, 'Sign out', () => void auth.signOut(), { destructive: false })} />
          </View>
        )}
      </Row>
      {/* Destructive, so it stands apart below the group, and still asks first. */}
      <View className="mt-6 items-start gap-0.5">
        <TextButton label="Start a fresh conversation" tone="danger" onPress={reset} />
        <Text className="text-meta text-ink-2">Clears the chat. The profile and memories stay.</Text>
      </View>
    </Section>
  );
}
