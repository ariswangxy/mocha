import { useCallback, useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { HeaderAction, PageColumn, pageBand, pageBody, ScreenHeader, SheetHeader } from '@/components/ScreenHeader';
import { AccountAvatar, openHelp, useLogOut } from '@/components/Account';
import { PetAvatar } from '@/components/PetCat';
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
import { useAccount } from '@/lib/account';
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
 * Her profile, about her only: who she is, her journey, what the rescue and vet said, what Mocha
 * remembers, who to call. `sheet` on phones and narrow web (from her avatar in the header), `pet`
 * as a page in the desktop shell. Your account is apart from her (AccountPage).
 */
export function ProfileView({ mode }: { mode: 'sheet' | 'pet' }) {
  const { versions, bump } = useData();
  // Her record is the app's one copy (PetProvider): the rail, this title and every avatar read
  // the same state, so her name is here on the first frame whenever it has loaded anywhere.
  const petState = usePetState();
  const pet = petState.data;
  const [draft, setDraft] = useState<Partial<Pet>>({});
  const [memories, setMemories] = useState<Memory[]>([]);
  const [error, setError] = useState<string | null>(null); // a save or edit that failed
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false); // memories, fetched here
  const [saving, setSaving] = useState(false);
  // Read first: the profile opens as an overview, and Edit turns its details into fields.
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      setMemories(await api.listMemories());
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
  const page = mode === 'pet';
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

  return (
    <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Her name heads her own page (in her header, with Edit beside it), so reading needs no
          title bar on desktop; a phone's sheet keeps only its way out. Editing has its own bar. */}
      {editing ? (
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
        {/* Edit and back (saved or cancelled): the other view comes up in place, nothing moves. */}
        <Replay on={editing} from={{ opacity: 0 }}>
          {editing && pet ? form : reading}
        </Replay>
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

/**
 * Your account and the app's settings, in one page apart from her: who you are (your initial,
 * name and sign-in), then Settings (reminders, the server, starting the chat over), then Help.
 * Titled "Account & settings" on desktop, where the account menu opens it, and "Profile" on
 * phones, after the tab. It reads the same account record as the sidebar, so a new name shows in
 * both at once.
 */
export function AccountPage() {
  const account = useAccount();
  const wide = useWide();
  const [error, setError] = useState<string | null>(null);
  const { data, error: loadError, retry } = account.settings;
  return (
    <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={wide ? 'Account & settings' : 'Profile'} />
      <ScrollView keyboardShouldPersistTaps="handled" style={wide ? pageBand.scroll : undefined} contentContainerStyle={{ paddingBottom: wide ? 56 : space.xxl }}>
        {error ? <Notice text={error} tone="error" /> : null}
        <PageColumn fit="reading">
          {data ? (
            <AccountSections initialName={data.caregiver_name} onError={setError} />
          ) : (
            <View className="mx-6 mt-6">
              {loadError ? (
                <LoadError title="Couldn't load your account" message={loadError} onRetry={retry} inset={0} />
              ) : (
                <View accessibilityLabel="Loading">
                  <SkeletonRows count={4} inset={0} />
                </View>
              )}
            </View>
          )}
        </PageColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AccountSections({ initialName, onError }: { initialName: string; onError: (e: string) => void }) {
  const account = useAccount();
  const { bump } = useData();
  const logOut = useLogOut();
  const wide = useWide();
  // The deployed web app always talks to its own /api; the address is only worth editing on a phone or in development.
  const showServer = Platform.OS !== 'web' || __DEV__;
  const [name, setName] = useState(initialName);
  const [notifOn, setNotifOn] = useState<boolean | null>(null);
  const [server, setServer] = useState(getServerUrl());
  const [serverStatus, setServerStatus] = useState<string | null>(null);

  useEffect(() => {
    ensurePermission(false).then(setNotifOn);
  }, []);

  // The name saves when you leave the field; if it changed, a quiet "Saved" says so, and the
  // sidebar and menu take the new name.
  const [before, setBefore] = useState(name);
  const [saves, setSaves] = useState(0);
  const saveName = async () => {
    const changed = name.trim() !== before.trim();
    try {
      account.settings.set(await api.updateSettings({ caregiver_name: name.trim() }));
      if (changed) {
        setSaves((n) => n + 1);
        bump(['settings']);
      }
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
        bump(['chat']);
        router.navigate('/');
      } catch (e) {
        onError((e as Error).message);
      }
    });

  return (
    <>
      {/* Who you are, at a glance: the same disc and name as the sidebar's account control. */}
      <View className={cn('mx-6 flex-row items-center gap-4', wide ? 'mt-0' : 'mt-6')}>
        <AccountAvatar account={account} size={56} />
        <View className="min-w-0 flex-1">
          <Text className="text-heading font-semibold" numberOfLines={1}>{account.name ?? account.username}</Text>
          <Text className="text-body-sm text-ink-2" numberOfLines={1}>{account.detail}</Text>
        </View>
      </View>

      <Section title="Your account">
        <Row label="Your name">
          <View className="w-full max-w-[320px] justify-center">
            <Field value={name} onChangeText={setName} onFocus={() => setBefore(name)} onBlur={saveName} placeholder="Optional" label="Your name" />
            <SavedMark at={saves} />
          </View>
        </Row>
        <Row label={account.demo ? 'Demo' : 'Username'} last>
          <View className="flex-row items-center gap-3">
            {account.demo ? null : <Text className="text-body-sm">{account.username}</Text>}
            <TextButton label={logOut.label} tone="quiet" onPress={logOut.run} />
          </View>
        </Row>
      </Section>

      <Section title="Settings">
        <Row label="Reminders">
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
        <Row label="Conversation" last>
          <TextButton label="Start fresh" tone="danger" onPress={reset} />
        </Row>
      </Section>
      <Text className="text-meta text-ink-2 mx-6 mt-3">Starting fresh clears the chat. Her profile and memories stay.</Text>

      <Section title="Help">
        <Row label="Help & feedback" last>
          <TextButton label="Open GitHub Issues" onPress={openHelp} />
        </Row>
      </Section>
    </>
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
