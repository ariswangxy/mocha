import { useCallback, useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { HeaderAction, PageColumn, pageBand, pageBody, PageFrame, ScreenHeader, SheetHeader } from '@/components/ScreenHeader';
import { PetAvatar } from '@/components/PetAvatar';
import { Replay, useFlash } from '@/components/Motion';
import { HeaderSkeleton, JourneyStages, ProfileHeader, ProfileSections } from '@/components/ProfileParts';
import { petSubtitle, usePetState } from '@/lib/pet';
import { DateTimeField, GrowingInput, Row, Section, TextButton, Toggle } from '@/components/Form';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn, fieldFocusRing } from '@/lib/utils';
import { Check } from 'lucide-react-native';
import { Notice } from '@/components/Chat';
import { LoadError, SkeletonRows } from '@/components/States';
import { api, defaultServerUrl, getServerUrl, setServerUrl } from '@/lib/api';
import { fromYmd, ymd } from '@/lib/dates';
import { useAuth } from '@/lib/auth';
import { confirmAction, notify } from '@/lib/confirm';
import { ensurePermission, remindersSupported, syncNotifications } from '@/lib/notifications';
import { useData } from '@/lib/store';
import { STAGES, type FosterStage, type Memory, type Pet } from '@/lib/types';
import { layout, space } from '@/theme';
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
  const journey = shown?.arrival_date ? petSubtitle(shown).split(' · ').pop() : '';
  const wide = useWide();
  const { width } = useWindowDimensions();
  const page = mode !== 'sheet';
  // Her page, wide enough for both: what Mocha remembers on the left (60), the rescue's and vet's
  // word and who to call on the right (40). Narrower, one column.
  const columns = mode === 'pet' && width >= 1180;
  const petName = text('name');
  const onChanged = () => {
    bump(['memories']);
    load();
  };
  const contacts = CONTACT_FIELDS.map((f) => ({ ...f, value: text(f.key) }));

  // Her page and the sheet read the same way: her header and journey as soon as her record is here
  // (from the shared copy, so usually on the first frame), then the sections once memories load.
  const frame: ViewStyle | undefined =
    mode === 'pet' && wide
      ? { ...pageBody('full'), maxWidth: layout.profile + layout.gutter * 2, alignSelf: 'flex-start', paddingTop: layout.top }
      : wide
        ? { ...pageBody('reading'), paddingTop: layout.top }
        : undefined;
  const reading = (
    <View className={wide ? undefined : 'px-6 pt-5'} style={frame}>
      {pet ? (
        <>
          <ProfileHeader pet={pet} wide={wide} onEdit={() => setEditing(true)} />
          <JourneyStages stage={pet.foster_stage} name={pet.name.trim()} sex={pet.sex} />
        </>
      ) : petState.error ? (
        <LoadError
          title="Couldn't load the profile"
          message={petState.error}
          onRetry={() => {
            // One Try again for the whole page: her record, and memories if they failed too.
            petState.retry();
            if (!loaded) load();
          }}
          inset={0}
        />
      ) : (
        <HeaderSkeleton wide={wide} />
      )}
      {pet && loaded ? (
        <>
          {loadError ? <Notice text={`Couldn't refresh the profile. ${loadError}`} tone="error" /> : null}
          <ProfileSections
            name={petName}
            memories={memories}
            contacts={contacts}
            columns={columns}
            onChanged={onChanged}
            onError={setError}
          />
          {mode === 'sheet' ? (
            <SettingsSection className="mx-0 mt-12" name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />
          ) : null}
        </>
      ) : pet && loadError ? (
        <View className="mt-10">
          <LoadError title="Couldn't load what Mocha remembers" message={loadError} onRetry={load} inset={0} />
        </View>
      ) : pet ? (
        <View className="mt-12" accessibilityLabel="Loading">
          <SkeletonRows count={4} inset={0} />
        </View>
      ) : null}
    </View>
  );

  // The form, on the page's reading column: her details, then rescue and vet.
  const form = (
    <PageColumn fit="reading">
      <View className={cn('mx-6 flex-row items-center gap-4', !wide && 'mt-2')}>
        <PetAvatar size={64} />
        <View className="min-w-0 flex-1">
          <Text className={cn('font-voice-semibold text-pet-name', !petName && 'text-ink-2')} numberOfLines={1}>
            {petName || 'Your foster cat'}
          </Text>
          {details ? <Text className="text-body-sm">{details}</Text> : null}
          {journey ? <Text className="text-meta text-ink-2">{journey}</Text> : null}
        </View>
      </View>
      <Section title={petName ? `About ${petName}` : 'About your cat'}>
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
      </Section>
      <Section title="Rescue and vet">
        {CONTACT_FIELDS.map((f, i) => (
          <Row key={f.key} label={f.label} stacked={f.contact} last={i === CONTACT_FIELDS.length - 1}>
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
        ))}
      </Section>
    </PageColumn>
  );

  const settings = !loaded ? (
    <View className={wide ? undefined : 'mx-6 mt-6'} style={wide ? pageBody('reading') : undefined}>
      {loadError ? (
        <LoadError title="Couldn't load your settings" message={loadError} onRetry={load} inset={0} />
      ) : (
        <View accessibilityLabel="Loading">
          <SkeletonRows count={4} inset={0} />
        </View>
      )}
    </View>
  ) : (
    <PageFrame fit="reading">
      <SettingsSection page name={name} setName={setName} onError={setError} onReset={() => bump(['chat'])} />
    </PageFrame>
  );

  return (
    <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Her name heads her own page (in her header, with Edit beside it), so reading needs no
          title bar on desktop; a phone's sheet keeps only its way out. Editing has its own bar. */}
      {mode === 'settings' ? (
        <ScreenHeader title="Settings" />
      ) : editing ? (
        mode === 'pet' ? (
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
          <SheetHeader title="Edit profile" cancelLabel="Cancel" onCancel={cancelEdit} onSave={save} canSave={!saving && dirty} />
        )
      ) : mode === 'sheet' ? (
        <ScreenHeader variant="sheet" title="" leading={<HeaderAction quiet label="Close" onPress={() => router.back()} />} trailing={null} />
      ) : null}
      <ScrollView keyboardShouldPersistTaps="handled" style={wide ? pageBand.scroll : undefined} contentContainerStyle={{ paddingBottom: page ? 56 : space.xxl }}>
        {error ? <Notice text={error} tone="error" /> : null}
        {mode === 'settings' ? (
          settings
        ) : (
          // Edit and back (saved or cancelled): the other view comes up in place, nothing moves.
          <Replay on={editing} from={{ opacity: 0 }}>
            {editing && pet ? form : reading}
          </Replay>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** An editable value in a profile row: the registry Input, up to 320px wide. */
function Field({ label, ...props }: React.ComponentProps<typeof Input> & { label: string }) {
  return <Input accessibilityLabel={label} {...props} className="w-full max-w-[320px]" />;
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

  // On her profile sheet the account follows her sections, under a heading of the same size.
  return (
    <Section title="Account" className={className} large>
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
