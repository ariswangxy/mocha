import { useCallback, useEffect, useState } from 'react';
import { freshIds } from '@/lib/motionLogic';
import { Animated, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { HeaderAction, PageColumn, pageBand, pageBody, PageFrame, ScreenHeader, SheetHeader } from '@/components/ScreenHeader';
import { PetAvatar } from '@/components/PetAvatar';
import { MochaCat } from '@/components/MochaCat';
import { FadeIn, Replay, useFlash } from '@/components/Motion';
import { petSubtitle, petTitle, usePetState } from '@/lib/pet';
import { DateTimeField, GrowingInput, Row, Section, TextButton, Toggle } from '@/components/Form';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn, fieldFocusRing, focusRing } from '@/lib/utils';
import { Check, Phone, Pin } from 'lucide-react-native';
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
import { motion, space } from '@/theme';
import { useWide } from '@/lib/useWide';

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

/** Memories shown before "Show all" (the rescue's instructions always show). */
const MEMORY_PREVIEW = 8;

/** Memories by kind, in the order they matter: what the rescue and vet said, then health and care. */
const MEMORY_ORDER: MemoryCategory[] = ['instruction', 'health', 'diet', 'routine', 'behavior', 'preference', 'other'];
const MEMORY_GROUP: Record<MemoryCategory, string> = {
  instruction: 'Rescue and vet instructions',
  health: 'Health',
  diet: 'Diet',
  routine: 'Routine',
  behavior: 'Behavior',
  preference: 'Preferences',
  other: 'Notes',
};

/**
 * Her profile, three ways. `sheet` (phones and narrow web): one sheet with her details, memories,
 * contacts and the account. On desktop it splits in two pages in the shell: `pet`, about her only
 * (who she is, her journey, what the rescue and vet said, what Mocha remembers, who to call), and
 * `settings`, the account and the advanced options.
 */
export function ProfileView({ mode }: { mode: 'sheet' | 'pet' | 'settings' }) {
  const { versions, bump } = useData();
  // Her record is the app's one copy (PetProvider): the rail, this title and every avatar read
  // the same state, so her name is here on the first frame whenever it has loaded anywhere.
  const petState = usePetState();
  const pet = petState.data;
  const [draft, setDraft] = useState<Partial<Pet>>({});
  const [name, setName] = useState('');
  const [memories, setMemories] = useState<Memory[]>([]);
  const [error, setError] = useState<string | null>(null); // a save or edit that failed
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false); // memories and the account, fetched here
  const [saving, setSaving] = useState(false);
  // Read first: the profile opens as an overview, and Edit turns its details into fields.
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([api.listMemories(), api.getSettings()]);
      setMemories(m);
      setName(s.caregiver_name);
      setLoadError(null);
      setLoaded(true);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, versions.memories]);

  const value = <K extends keyof Pet>(k: K): Pet[K] | undefined => (k in draft ? (draft[k] as Pet[K]) : pet?.[k]);
  const set = (patch: Partial<Pet>) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = Object.keys(draft).length > 0;
  const text = (k: keyof Pet) => ((value(k) as string | null | undefined) ?? '').trim();

  const save = async () => {
    setSaving(true);
    try {
      if (dirty) petState.set(await api.updatePet(draft));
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
  // Only the days together: the stage has its own row just below.
  const journey = shown?.arrival_date ? petSubtitle(shown).split(' · ').pop() : '';
  const stageLabel = STAGES.find((s) => s.value === value('foster_stage'))?.label;
  const stageIndex = STAGES.findIndex((s) => s.value === value('foster_stage'));
  const wide = useWide();
  const page = mode !== 'sheet';

  return (
    <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {mode === 'settings' ? (
        <ScreenHeader title="Settings" />
      ) : mode === 'pet' ? (
        editing ? (
          <ScreenHeader
            title="Edit profile"
            trailing={
              <>
                <HeaderAction quiet label="Cancel" onPress={cancelEdit} />
                <HeaderAction label="Save" onPress={save} disabled={saving || !dirty} />
              </>
            }
          />
        ) : (
          // Her page has a title like every page: her name, with Edit on its row. Her portrait and
          // details open the page below it.
          <ScreenHeader
            title={petTitle(petState)}
            trailing={pet ? <HeaderAction quiet label="Edit" onPress={() => setEditing(true)} /> : null}
          />
        )
      ) : editing ? (
        <SheetHeader title="Edit profile" cancelLabel="Cancel" onCancel={cancelEdit} onSave={save} canSave={!saving && dirty} />
      ) : (
        <SheetHeader title="Profile" cancelLabel="Close" onSave={pet ? () => setEditing(true) : undefined} saveLabel="Edit" />
      )}
      <ScrollView keyboardShouldPersistTaps="handled" style={wide ? pageBand.scroll : undefined} contentContainerStyle={{ paddingBottom: page ? 56 : space.xxl }}>
        {error ? <Notice text={error} tone="error" /> : null}

        {/* Until her record has loaded there is nothing to edit: a form of placeholders here
            could be saved over the real profile. */}
        {!pet || !loaded ? (
          <View className={wide ? undefined : 'mx-6 mt-6'} style={wide ? pageBody('reading') : undefined}>
            {(!pet && petState.error) || (!loaded && loadError) ? (
              <LoadError
                title="Couldn't load the profile"
                message={(!pet && petState.error) || loadError || ''}
                onRetry={() => {
                  if (!pet) petState.retry();
                  if (!loaded) load();
                }}
                inset={0}
              />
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

        {/* Edit and back (saved or cancelled): the other view comes up in place, nothing moves. */}
        <Replay on={editing} from={{ opacity: 0 }}>
        {editing ? (
        // Editing keeps the plain form, on the page column.
        <PageColumn fit="reading">
        {/* Who she is, compact: her avatar, her name, one line of details, where you are together. */}
        <View className={cn('mx-6 flex-row items-center gap-4', !wide && 'mt-2')}>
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

        {/* 4. Account settings (desktop: their own page) */}
        {mode === 'sheet' ? <SettingsSection name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} /> : null}
        </PageColumn>
        ) : mode === 'settings' ? (
          <PageFrame fit="reading">
            <SettingsSection page name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />
          </PageFrame>
        ) : mode === 'pet' ? (
          <PageFrame fit="reading">
            {/* Who she is, under the page's title (her name): her portrait and her details. */}
            <View className="flex-row items-center gap-4">
              <PetAvatar size={64} />
              <Text className="text-body-sm text-ink-2 min-w-0 flex-1">
                {[details, text('weight'), journey].filter(Boolean).join(' · ') || 'Add her details'}
              </Text>
            </View>
            {text('notes') ? <Text className="text-body-sm text-ink-2 mt-4">{text('notes')}</Text> : null}
            <JourneyBar current={stageIndex} arrived={value('arrival_date') ? formatDay(value('arrival_date') as string) : ''} />
            <MemorySection page memories={memories} onChanged={() => { bump(['memories']); load(); }} onError={setError} />
            <CallList fields={CONTACT_FIELDS.map((f) => ({ ...f, value: text(f.key) }))} />
          </PageFrame>
        ) : (
        // The profile: on desktop two columns. Left, who she is: her portrait and name, where she
        // is in her foster journey, the facts, and who to call. Right, what Mocha remembers (the
        // rescue's instructions first, set apart), then the account.
        <View className={cn('mx-6 mt-6', wide && 'flex-row items-start gap-12')}>
          <View className="gap-8" style={wide ? { width: 288 } : undefined}>
            <View className={wide ? 'items-start' : 'flex-row items-center gap-4'}>
              <PetAvatar size={wide ? 88 : 64} />
              <View className={wide ? 'mt-4' : 'min-w-0 flex-1'}>
                <Text className={cn('font-voice-semibold text-hero', !text('name') && 'text-ink-2')} numberOfLines={1}>
                  {text('name') || 'Your foster cat'}
                </Text>
                {details ? <Text className="text-body-sm text-ink-2 mt-0.5">{details}</Text> : null}
              </View>
            </View>
            <Journey current={stageIndex} day={journey} />
            <Facts items={[
              { label: 'Weight', value: text('weight') },
              { label: 'Arrived', value: value('arrival_date') ? formatDay(value('arrival_date') as string) : '' },
            ]} notes={text('notes')} />
            <Contacts fields={CONTACT_FIELDS.map((f) => ({ ...f, value: text(f.key) }))} />
          </View>
          <View className={cn('min-w-0 flex-1', !wide && 'mt-10')}>
            <MemorySection className="mx-0 mt-0" memories={memories} onChanged={() => { bump(['memories']); load(); }} onError={setError} />
            <SettingsSection className="mx-0 mt-12" name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />
          </View>
        </View>
        )}
        </Replay>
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

/**
 * The foster journey: the five stages as a short vertical path. Behind her, quiet; where she is
 * now, a cocoa dot and the days together; what comes next, open.
 */
function Journey({ current, day }: { current: number; day?: string }) {
  return (
    <View>
      <Text role="heading" aria-level={2} className="text-section mb-3 font-semibold">Foster journey</Text>
      {STAGES.map((s, i) => {
        const now = i === current;
        const past = current >= 0 && i < current;
        const last = i === STAGES.length - 1;
        return (
          <View key={s.value} className="flex-row gap-3" accessibilityLabel={`${s.label}${now ? ', now' : past ? ', done' : ''}`}>
            <View className="w-2.5 items-center">
              {/* Moving on a stage: the new dot lands. */}
              <Replay on={now} from={{ scale: now ? 0.4 : 1 }} duration={motion.state}>
                <View className={cn('mt-[5px] size-2.5 rounded-full border-[1.5px]', now ? 'bg-brand border-brand' : past ? 'bg-ink-2 border-ink-2' : 'border-border bg-background')} />
              </Replay>
              {!last ? <View className={cn('my-1 w-px flex-1', past || now ? 'bg-ink-2/40' : 'bg-border')} /> : null}
            </View>
            <View className={cn('flex-1', !last && 'pb-2.5')}>
              <Text className={cn('text-body-sm', now ? 'font-semibold' : 'text-ink-2')}>{s.label}</Text>
              {now && day ? <Text className="text-meta text-ink-2">{day}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A few facts side by side, label over value; notes run full width under them. No rules. */
function Facts({ items, notes }: { items: { label: string; value: string }[]; notes?: string }) {
  return (
    <View className="gap-4">
      <View className="flex-row gap-6">
        {items.map((f) => (
          <View key={f.label} className="flex-1">
            <Text className="text-caption text-ink-2 font-medium">{f.label}</Text>
            <Text className={cn('text-body-sm', !f.value && 'text-placeholder')}>{f.value || 'Not added'}</Text>
          </View>
        ))}
      </View>
      {notes ? (
        <View>
          <Text className="text-caption text-ink-2 font-medium">Notes</Text>
          <Text className="text-body-sm">{notes}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Who to call: the rescue, its contact and the vet, each with a Call button when there is a number. */
function Contacts({ fields }: { fields: (Field & { value: string })[] }) {
  return (
    <View>
      <Text role="heading" aria-level={2} className="text-section mb-3 font-semibold">Rescue and vet</Text>
      <View className="gap-4">
        {fields.map((f) => {
          const call = f.contact ? phoneLink(f.value) : null;
          return (
            <View key={f.key}>
              <Text className="text-caption text-ink-2 font-medium">{f.label}</Text>
              <Text className={cn('text-body-sm', !f.value && 'text-placeholder')}>{f.value || 'Not added'}</Text>
              {call ? (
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
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** A read-only line in the edit form's sections: label on the left, value on the right (or below). */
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

function MemorySection({ memories, onChanged, onError, className, page }: { memories: Memory[]; onChanged: () => void; onError: (e: string) => void; className?: string; page?: boolean }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  // The rescue's instructions, always, set apart; then the rest by kind, a few at a time.
  const instructions = memories.filter((m) => m.category === 'instruction');
  const rest = MEMORY_ORDER.slice(1).flatMap((c) => memories.filter((m) => m.category === c));
  const visibleRest = showAll ? rest : rest.slice(0, MEMORY_PREVIEW);
  const groups = MEMORY_ORDER.slice(1)
    .map((c) => [c, visibleRest.filter((m) => m.category === c)] as const)
    .filter(([, ms]) => ms.length > 0);
  const [text, setText] = useState('');
  const [adding, setAdding] = useState('');
  // Memories that arrive while you're here (added below, or kept by Mocha in the chat) rise in;
  // the ones already here when the page opened are simply there.
  const [seen, setSeen] = useState<Set<number>>(() => new Set(memories.map((m) => m.id)));
  const [fresh, setFresh] = useState<Set<number>>(() => new Set());
  const [shownList, setShownList] = useState(memories);
  if (shownList !== memories) {
    setShownList(memories);
    const arrived = freshIds(seen, memories);
    if (arrived.size) setFresh(arrived);
    setSeen(new Set([...seen, ...memories.map((m) => m.id)]));
  }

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

  // One memory: tap to edit in place (Forget is there too), long press to forget.
  const row = (m: Memory, pinned?: boolean) => (
    <FadeIn key={m.id} appear={fresh.has(m.id)} y={motion.rise * 2} duration={motion.layout}>
      {rowBody(m, pinned)}
    </FadeIn>
  );
  const rowBody = (m: Memory, pinned?: boolean) =>
    editing === m.id ? (
      <View key={m.id} className="py-2">
        <Textarea value={text} onChangeText={setText} autoFocus accessibilityLabel="Memory" />
        <View className="mt-2 flex-row items-center justify-between">
          <TextButton label="Forget" tone="danger" onPress={() => remove(m)} />
          <Button size="sm" onPress={() => commit(m)}>
            <Text>Done</Text>
          </Button>
        </View>
      </View>
    ) : (
      <Pressable
        key={m.id}
        accessibilityRole="button"
        accessibilityHint="Edit or forget this memory"
        onPress={() => { setEditing(m.id); setText(m.content); }}
        onLongPress={() => remove(m)}
        className={cn(
          '-mx-2.5 flex-row items-start gap-2.5 rounded-lg px-2.5 py-2 active:bg-pressed',
          Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
          focusRing
        )}
      >
        {pinned && !page ? <Icon as={Pin} size={14} strokeWidth={2} className="text-brand mt-[3px]" /> : null}
        <Text className={cn('flex-1', page ? 'text-body' : 'text-body-sm')}>{m.content}</Text>
      </Pressable>
    );

  const addField = (
    <Input
      value={adding}
      onChangeText={setAdding}
      onSubmitEditing={add}
      placeholder="Add something to remember"
      returnKeyType="done"
      accessibilityLabel="Add something to remember"
    />
  );

  if (page) {
    // Desktop, her page: what the rescue and vet said first, as its own section; then what Mocha
    // remembers, by kind under quiet labels. No panels: the headings and the air make the groups.
    return (
      <>
        {instructions.length ? (
          <Section title="From the rescue and vet" plain className="mx-0">
            {instructions.map((m) => row(m, true))}
          </Section>
        ) : null}
        <Section title="What Mocha remembers" plain className="mx-0">
          {rest.length === 0 ? (
            <View className="my-2 flex-row items-center gap-3">
              <MochaCat size={36} crop="head" mood="listen" still />
              <Text className="text-body-sm text-ink-2 flex-1">Nothing yet. As you chat, what matters about her collects here.</Text>
            </View>
          ) : null}
          {groups.map(([c, ms]) => (
            <View key={c} className="mb-4">
              <Text className="text-caption text-faint mb-0.5 font-medium">{MEMORY_GROUP[c]}</Text>
              {ms.map((m) => row(m))}
            </View>
          ))}
          {rest.length > MEMORY_PREVIEW ? (
            <View className="-mt-2 mb-3 items-start">
              <TextButton label={showAll ? 'Show fewer' : `Show all ${rest.length}`} tone="quiet" onPress={() => setShowAll((v) => !v)} />
            </View>
          ) : null}
          {addField}
        </Section>
      </>
    );
  }

  return (
    <Section title="Memories" plain className={className}>
      {memories.length === 0 ? (
        <View className="my-3 flex-row items-center gap-3">
          <MochaCat size={44} crop="head" mood="listen" still />
          <Text className="text-body-sm text-ink-2 flex-1">Nothing yet. As you chat, what matters about your cat collects here.</Text>
        </View>
      ) : null}
      {/* What the rescue and vet said is the one surface on the page: it outranks everything else. */}
      {instructions.length ? (
        <View className="bg-secondary mb-6 mt-1 rounded-xl px-4 pb-2 pt-3">
          <Text className="text-caption mb-1 font-semibold">{MEMORY_GROUP.instruction}</Text>
          {instructions.map((m) => row(m, true))}
        </View>
      ) : null}
      {groups.map(([c, ms]) => (
        <View key={c} className="mb-5">
          <Text className="text-caption text-ink-2 font-medium">{MEMORY_GROUP[c]}</Text>
          {ms.map((m) => row(m))}
        </View>
      ))}
      {rest.length > MEMORY_PREVIEW ? (
        <View className="-mt-2 mb-3 items-start">
          <TextButton label={showAll ? 'Show fewer' : `Show all ${rest.length}`} tone="quiet" onPress={() => setShowAll((v) => !v)} />
        </View>
      ) : null}
      {addField}
    </Section>
  );
}

function SettingsSection({ name, setName, onError, onReset, className, page }: {
  className?: string;
  /** Desktop, the Settings page: Account, then Advanced (the server, starting the chat over). */
  page?: boolean;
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

  // The name saves when you leave the field; if it changed, a quiet "Saved" says so.
  const [before, setBefore] = useState(name);
  const [saves, setSaves] = useState(0);
  const saveName = async () => {
    const changed = name.trim() !== before.trim();
    try {
      await api.updateSettings({ caregiver_name: name.trim() });
      if (changed) setSaves((n) => n + 1);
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
        if (page) router.navigate('/');
        else router.back();
      } catch (e) {
        onError((e as Error).message);
      }
    });

  const nameRow = (
    <Row label="Your name">
      <View className="w-full max-w-[320px] justify-center">
        <Field value={name} onChangeText={setName} onFocus={() => setBefore(name)} onBlur={saveName} placeholder="Optional" label="Your name" />
        <SavedMark at={saves} />
      </View>
    </Row>
  );
  const remindersRow = (
    <Row label="Reminders" last={page}>
      {!remindersSupported ? (
        <Text className="text-body-sm text-ink-2">In the phone app</Text>
      ) : notifOn ? (
        <Text className="text-body-sm">On</Text>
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
  );
  const accountRow = (
    <Row label="Account" last={!page}>
      {auth.state.status === 'signedIn' && auth.state.demo ? (
        <TextButton label="Exit demo" tone="quiet" onPress={() => confirmAction('Leave the demo?', 'This demo account and its data are deleted within a day.', 'Exit demo', () => void auth.signOut(), { destructive: false })} />
      ) : (
        <View className="flex-row items-center gap-3">
          <Text className="text-body-sm">{auth.state.status === 'signedIn' ? auth.state.username : ''}</Text>
          <TextButton label="Sign out" tone="quiet" onPress={() => confirmAction('Sign out of Mocha?', undefined, 'Sign out', () => void auth.signOut(), { destructive: false })} />
        </View>
      )}
    </Row>
  );

  const serverRow = showServer ? (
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
      ) : null;

  if (page) {
    return (
      <>
        <Section title="Account" className="mx-0 mt-0">
          {nameRow}
          {accountRow}
          {remindersRow}
        </Section>
        <Section title="Advanced" className="mx-0">
          {serverRow}
          <Row label="Conversation" last>
            <TextButton label="Start fresh" tone="danger" onPress={reset} />
          </Row>
        </Section>
        <Text className="text-meta text-ink-2 mt-3">Starting fresh clears the chat. Her profile and memories stay.</Text>
      </>
    );
  }

  return (
    <Section title="Account" className={className}>
      {nameRow}
      {remindersRow}
      {serverRow}
      {accountRow}
      {/* Destructive, so it stands apart below the group; the dialog explains what stays. */}
      <View className="mt-6 items-start">
        <TextButton label="Start a fresh conversation" tone="danger" onPress={reset} />
      </View>
    </Section>
  );
}

/**
 * Desktop, her page: the foster journey as one quiet line of five segments (behind her, a soft
 * taupe; now, cocoa; ahead, the hairline), with where she is and what comes next under it.
 */
function JourneyBar({ current, arrived }: { current: number; arrived: string }) {
  const now = STAGES[current];
  const next = STAGES[current + 1];
  return (
    <View className="mt-8" accessibilityLabel={now ? `Foster journey: ${now.label}` : 'Foster journey: stage not set'}>
      <View className="flex-row gap-1">
        {/* Moving on a stage: the new stage's segment fills from its left edge. */}
        {STAGES.map((s, i) => (
          <Replay key={s.value} on={i === current} from={{ scaleX: i === current ? 0 : 1 }} duration={motion.layout} style={segment}>
            <View className={cn('h-[3px] rounded-full', i === current ? 'bg-primary' : current >= 0 && i < current ? 'bg-ink-2/35' : 'bg-hairline')} />
          </Replay>
        ))}
      </View>
      <Text className="text-meta text-ink-2 mt-2">
        {now ? <Text className="text-meta text-foreground font-medium">{now.label}</Text> : 'Stage not set'}
        {next ? ` · next, ${next.label.toLowerCase()}` : ''}
        {arrived ? ` · arrived ${arrived}` : ''}
      </Text>
    </View>
  );
}

const segment = { flex: 1, transformOrigin: 'left center' } as const;

/**
 * "Saved", inside the end of a field that saves on its own: it fades in once the save lands,
 * stays a moment and goes. It takes no room, so nothing moves.
 */
function SavedMark({ at }: { at: number }) {
  const { opacity, shown } = useFlash(at);
  if (!shown) return null;
  return (
    <Animated.View pointerEvents="none" style={{ opacity, position: 'absolute', right: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLiveRegion="polite" role="status">
      <Icon as={Check} size={14} strokeWidth={2} className="text-success" />
      <Text className="text-meta text-ink-2">Saved</Text>
    </Animated.View>
  );
}

/** Desktop, her page: who to call, a row each, with a quiet Call where there is a number. */
function CallList({ fields }: { fields: (Field & { value: string })[] }) {
  return (
    <Section title="Who to call" plain className="mx-0">
      {fields.map((f) => {
        const call = f.contact ? phoneLink(f.value) : null;
        return (
          <View key={f.key} className="min-h-10 flex-row items-center gap-3 py-1">
            <Text className="text-body-sm text-faint w-24">{f.label}</Text>
            <Text className={cn('text-body flex-1', !f.value && 'text-placeholder')}>{f.value || 'Not added'}</Text>
            {call ? (
              <Button variant="ghost" size="sm" className="-mr-2.5 gap-1.5 px-2.5" onPress={() => Linking.openURL(call)} accessibilityLabel={`Call ${f.label === 'Vet' ? 'the vet' : 'your rescue'}`}>
                <Icon as={Phone} size={14} className="text-ink-2" />
                <Text className="text-ink-2">Call</Text>
              </Button>
            ) : null}
          </View>
        );
      })}
    </Section>
  );
}
