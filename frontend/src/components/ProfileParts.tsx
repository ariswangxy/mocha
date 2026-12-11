import { useState } from 'react';
import { Linking, Platform, Pressable, View, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { differenceInCalendarDays } from 'date-fns';
import { Clock, Heart, HeartPulse, House, PawPrint, Pencil, Phone, Pin, Plus, Stethoscope, StickyNote, Utensils, type LucideIcon } from 'lucide-react-native';
import { PetAvatar } from '@/components/PetCat';
import { MochaCat } from '@/components/MochaCat';
import { FadeIn, Replay } from '@/components/Motion';
import { TextButton } from '@/components/Form';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { fromYmd } from '@/lib/dates';
import { freshIds } from '@/lib/motionLogic';
import { phoneLink } from '@/lib/phone';
import { cn, focusRing } from '@/lib/utils';
import { useWide } from '@/lib/useWide';
import { STAGES, type FosterStage, type Memory, type MemoryCategory, type Pet } from '@/lib/types';
import { colors, layout, motion, tone } from '@/theme';

// ---------------------------------------------------------------------------------------------
// Her header: portrait, name (the page's one heading), Edit beside it, days together, her facts.

const FACTS: { key: 'age' | 'sex' | 'coat' | 'weight'; label: string }[] = [
  { key: 'age', label: 'Age' },
  { key: 'sex', label: 'Sex' },
  { key: 'coat', label: 'Coat' },
  { key: 'weight', label: 'Weight' },
];

/** "Day 4 together · arrived Dec 8", "Arrives in 3 days · Dec 14", or nothing without a date. */
function daysLine(arrival: string | null): string {
  if (!arrival) return '';
  const day = fromYmd(arrival);
  const thisYear = day.getFullYear() === new Date().getFullYear();
  const date = day.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(thisYear ? {} : { year: 'numeric' }) });
  const n = differenceInCalendarDays(new Date(), day);
  if (n >= 0) return `Day ${n + 1} together · arrived ${date}`;
  if (n === -1) return `Arrives tomorrow · ${date}`;
  return `Arrives in ${-n} days · ${date}`;
}

export function ProfileHeader({ pet, wide, onEdit }: { pet: Pet; wide: boolean; onEdit: () => void }) {
  const name = pet.name.trim();
  const days = daysLine(pet.arrival_date);
  const facts = FACTS.map((f) => ({ ...f, value: (pet[f.key] ?? '').trim() })).filter((f) => f.value);
  const notes = pet.notes.trim();
  return (
    <View testID="profile-header">
      <View className={cn('flex-row', wide ? 'items-start gap-6' : 'items-center gap-4')}>
        <PetAvatar size={wide ? 104 : 80} alive />
        <View className={cn('min-w-0 flex-1', wide && 'pt-2')}>
          <View className="flex-row items-center gap-2">
            <Text role="heading" aria-level={1} className={cn('font-voice-semibold text-hero min-w-0 shrink', !name && 'text-ink-2')} numberOfLines={2}>
              {name || 'Your foster cat'}
            </Text>
            <Button variant="ghost" size="sm" className="shrink-0" onPress={onEdit} accessibilityLabel={name ? `Edit ${name}'s profile` : 'Edit the profile'}>
              <Icon as={Pencil} size={14} className="text-ink-2" />
              <Text className="text-ink-2">Edit</Text>
            </Button>
          </View>
          {days ? <Text className="text-body text-ink-2 mt-1">{days}</Text> : null}
          {wide ? <Facts facts={facts} wide /> : null}
        </View>
      </View>
      {wide ? null : <Facts facts={facts} />}
      {notes ? (
        <Text className="text-body-sm text-ink-2 mt-4" style={{ maxWidth: layout.readable }}>
          {notes}
        </Text>
      ) : null}
    </View>
  );
}

/** Her facts, each its own label over value; only what is known. */
function Facts({ facts, wide }: { facts: { key: string; label: string; value: string }[]; wide?: boolean }) {
  if (!facts.length) return <Text className="text-body-sm text-ink-2 mt-4">Age, sex, coat and weight go here. Add them with Edit.</Text>;
  return (
    <View className={cn('mt-5 flex-row flex-wrap gap-y-3', wide ? 'gap-x-10' : 'gap-x-6')}>
      {facts.map((f) => (
        <View key={f.key} style={wide ? undefined : half} accessible accessibilityLabel={`${f.label}: ${f.value}`}>
          <Text className="text-meta text-ink-2">{f.label}</Text>
          <Text className="text-body font-medium">{f.value}</Text>
        </View>
      ))}
    </View>
  );
}
const half: ViewStyle = { minWidth: '40%' };

/**
 * Her header while her record loads (a cold start): the same shapes in the same places, so her
 * portrait, name and line land without anything below them moving. Screen readers hear "Loading".
 */
export function HeaderSkeleton({ wide }: { wide: boolean }) {
  const size = wide ? 104 : 80;
  return (
    <View accessibilityLabel="Loading">
      <View className={cn('flex-row', wide ? 'items-start gap-6' : 'items-center gap-4')}>
        <Skeleton className="rounded-full" style={{ width: size, height: size }} />
        <View className={cn('min-w-0 flex-1', wide && 'pt-2')}>
          <View className="justify-center">
            <Text role="heading" aria-level={1} aria-label="Loading" className="font-voice-semibold text-hero">
              {' '}
            </Text>
            <Skeleton className="absolute left-0 w-40 rounded-full" style={{ top: '22%', height: '56%' }} />
          </View>
          <Skeleton className="mt-2 h-4 w-56 rounded-full" />
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// The foster journey: the five stages named, hers marked, and a word on where she is. A guide,
// not a schedule.

type Words = { name: string; poss: string; obj: string };

/** What each stage tends to be like, said gently. The rescue sets the pace, and so does she. */
const STAGE_NOTES: Record<FosterStage, (w: Words) => { title: string; body: string }> = {
  unknown: () => ({ title: 'No stage yet', body: 'Choose one with Edit, or tell Mocha how things are going.' }),
  preparing: () => ({ title: 'Getting ready', body: 'A quiet room, somewhere to hide and the rescue’s instructions are plenty to start with.' }),
  settling_in: (w) => ({
    title: `Finding ${w.poss} feet`,
    body: `Hiding, eating little and sleeping a lot are normal at first. Let ${w.name} come to you; trust builds at ${w.poss} own pace.`,
  }),
  daily_care: () => ({ title: 'Into a rhythm', body: 'Meals, play and quiet time on a routine that suits you both. Some days are wobblier than others, and that’s fine.' }),
  adoption_prep: (w) => ({
    title: 'Getting ready for a new home',
    body: `What you know about ${w.name}, the little habits and favourite things, helps the rescue find the right match.`,
  }),
  goodbye: (w) => ({ title: 'Saying goodbye', body: `Handing over is hard, and missing ${w.obj} is part of fostering well. You gave ${w.name} a good start.` }),
};

/** her/him from the free-text sex field; their/them when it doesn't say. */
function words(name: string, sex: string): Words {
  const s = sex.toLowerCase();
  const female = /\b(female|girl|f|she|queen)\b/.test(s);
  const male = !female && /\b(male|boy|m|he|tom)\b/.test(s);
  return {
    name: name || 'your cat',
    poss: female ? 'her' : male ? 'his' : 'their',
    obj: female ? 'her' : male ? 'him' : 'them',
  };
}

export function JourneyStages({ stage, name, sex }: { stage: FosterStage; name: string; sex: string }) {
  const current = STAGES.findIndex((s) => s.value === stage);
  const note = STAGE_NOTES[stage](words(name, sex));
  return (
    <View className="mt-10">
      <Text role="heading" aria-level={2} className="text-heading font-semibold">
        Foster journey
      </Text>
      <View
        className="mt-4 flex-row gap-1.5"
        accessible
        accessibilityLabel={current >= 0 ? `Stage ${current + 1} of ${STAGES.length}: ${STAGES[current].label}` : 'No stage set'}
      >
        {STAGES.map((s, i) => {
          const now = i === current;
          const behind = current >= 0 && i < current;
          return (
            <View key={s.value} className="min-w-0 flex-1 gap-2">
              {/* Moving on a stage: the new stage's segment fills from its left edge. */}
              <Replay on={now} from={{ scaleX: now ? 0 : 1 }} duration={motion.layout} style={fromLeft}>
                <View className={cn('h-1.5 rounded-full', now ? 'bg-primary' : behind ? 'bg-ink-2/35' : 'bg-hairline')} />
              </Replay>
              <Text className={cn('text-caption', now ? 'text-foreground font-medium' : 'text-ink-2')}>{s.label}</Text>
            </View>
          );
        })}
      </View>
      <View className="bg-quiet mt-4 rounded-xl px-4 py-3.5">
        <Text className="text-body font-semibold">{note.title}</Text>
        <Text className="text-body-sm text-ink-2 mt-0.5" style={measure}>{note.body}</Text>
      </View>
      <Text className="text-meta text-ink-2 mt-2">A rough guide, not a schedule: every cat moves at their own pace.</Text>
    </View>
  );
}
const fromLeft = { transformOrigin: 'left center' } as const;
const measure: ViewStyle = { maxWidth: layout.readable };

// ---------------------------------------------------------------------------------------------
// The sections under the journey: what Mocha remembers, the rescue's and vet's word, who to call.

/** Memories shown before "Show all" (the rescue's and vet's instructions always show). */
const PREVIEW = 8;
const KINDS: MemoryCategory[] = ['health', 'diet', 'routine', 'behavior', 'preference', 'other'];
const KIND: Record<Exclude<MemoryCategory, 'instruction'>, { label: string; icon: LucideIcon }> = {
  health: { label: 'Health', icon: HeartPulse },
  diet: { label: 'Diet', icon: Utensils },
  routine: { label: 'Routine', icon: Clock },
  behavior: { label: 'Behavior', icon: PawPrint },
  preference: { label: 'Preferences', icon: Heart },
  other: { label: 'Notes', icon: StickyNote },
};

type Contact = { key: string; label: string; value: string; contact?: boolean };

/**
 * One memory open for editing at a time, wherever it sits: its text, Done, and Forget (which
 * asks first). Shared by the instructions and the rest.
 */
function useMemoryEditor(onChanged: () => void, onError: (e: string) => void) {
  const [editing, setEditing] = useState<number | null>(null);
  const [text, setText] = useState('');
  return {
    editing,
    text,
    setText,
    start: (m: Memory) => {
      setEditing(m.id);
      setText(m.content);
    },
    cancel: () => setEditing(null),
    commit: async (m: Memory) => {
      try {
        if (text.trim() && text.trim() !== m.content) await api.updateMemory(m.id, { content: text.trim() });
        setEditing(null);
        onChanged();
      } catch (e) {
        onError((e as Error).message);
      }
    },
    remove: (m: Memory) =>
      confirmAction('Forget this?', m.content, 'Forget', async () => {
        try {
          await api.deleteMemory(m.id);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          setEditing(null);
          onChanged();
        } catch (e) {
          onError((e as Error).message);
        }
      }),
  };
}
type Editor = ReturnType<typeof useMemoryEditor>;

/** A memory open in place: the whole text (an instruction keeps its "Vet:" or "Rescue:"), Forget, Cancel and Done. */
function MemoryEditor({ m, editor }: { m: Memory; editor: Editor }) {
  return (
    <View className="py-2">
      <Textarea value={editor.text} onChangeText={editor.setText} autoFocus accessibilityLabel="Memory" />
      <View className="mt-2 flex-row items-center justify-between">
        <TextButton label="Forget" tone="danger" onPress={() => editor.remove(m)} />
        <View className="flex-row items-center gap-3">
          <TextButton label="Cancel" tone="quiet" onPress={editor.cancel} />
          <Button size="sm" onPress={() => editor.commit(m)}>
            <Text>Done</Text>
          </Button>
        </View>
      </View>
    </View>
  );
}

const rowPress = cn('rounded-lg active:bg-pressed', Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }), focusRing);

export function ProfileSections({ name, memories, contacts, columns, onChanged, onError }: {
  name: string;
  memories: Memory[];
  contacts: Contact[];
  /** Side by side (60/40), or one column. */
  columns: boolean;
  onChanged: () => void;
  onError: (e: string) => void;
}) {
  const editor = useMemoryEditor(onChanged, onError);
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
  const arrive = (m: Memory, body: React.ReactNode) => (
    <FadeIn key={m.id} appear={fresh.has(m.id)} y={motion.rise * 2} duration={motion.layout}>
      {body}
    </FadeIn>
  );

  const care = <CareInstructions items={memories.filter((m) => m.category === 'instruction')} editor={editor} arrive={arrive} />;
  const know = <GettingToKnow name={name} memories={memories.filter((m) => m.category !== 'instruction')} editor={editor} arrive={arrive} onChanged={onChanged} onError={onError} />;
  const call = <WhoToCall contacts={contacts} />;
  if (columns)
    return (
      <View className="mt-12 flex-row items-start gap-12">
        <View className="min-w-0" style={{ flex: 3 }}>{know}</View>
        <View className="min-w-0 gap-10" style={{ flex: 2 }}>
          {care}
          {call}
        </View>
      </View>
    );
  // One column: the rescue's and vet's word first, because it is what's needed in a hurry.
  return (
    <View className="mt-10 gap-10">
      {care}
      {know}
      {call}
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text role="heading" aria-level={2} className="text-heading font-semibold">
      {children}
    </Text>
  );
}

// The rescue's and vet's instructions are memories too, saved by Mocha starting with their source
// ("Vet: …", "Rescue: …"). The source becomes the label and the text reads on its own.
type Source = 'vet' | 'rescue' | 'either';
const SOURCES: Record<Source, { label: string; icon: LucideIcon; tint: string; ink: string }> = {
  vet: { label: 'From your vet', icon: Stethoscope, tint: tone.sky.tint, ink: tone.sky.ink },
  // The rescue's word is cocoa, never caramel: it isn't Mocha's suggestion.
  rescue: { label: 'From the rescue', icon: House, tint: tone.neutral.tint, ink: colors.ink },
  either: { label: 'From the rescue or vet', icon: Pin, tint: tone.neutral.tint, ink: colors.ink2 },
};

export function instructionSource(content: string): { source: Source; text: string } {
  const m = content.match(/^\s*(the vet|vet|veterinarian|the rescue|rescue|shelter|foster coordinator)\s*[:\-–—]\s*/i);
  if (!m) return { source: 'either', text: content };
  const rest = content.slice(m[0].length);
  return { source: /vet/i.test(m[1]) ? 'vet' : 'rescue', text: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

function CareInstructions({ items, editor, arrive }: { items: Memory[]; editor: Editor; arrive: (m: Memory, body: React.ReactNode) => React.ReactNode }) {
  return (
    <View>
      <Heading>Care instructions</Heading>
      {items.length === 0 ? (
        <Text className="text-body-sm text-ink-2 mt-3">Nothing from the rescue or vet yet. When you tell Mocha what they said, it’s kept here as they said it.</Text>
      ) : (
        <View className="bg-quiet mt-4 rounded-xl px-4 py-1">
          {items.map((m, i) =>
            arrive(
              m,
              editor.editing === m.id ? (
                <View className={cn(i > 0 && 'border-hairline border-t')}>
                  <MemoryEditor m={m} editor={editor} />
                </View>
              ) : (
                <Instruction m={m} first={i === 0} onPress={() => editor.start(m)} onLongPress={() => editor.remove(m)} />
              ),
            ),
          )}
        </View>
      )}
    </View>
  );
}

function Instruction({ m, first, onPress, onLongPress }: { m: Memory; first: boolean; onPress: () => void; onLongPress: () => void }) {
  const { source, text } = instructionSource(m.content);
  const s = SOURCES[source];
  return (
    <View className={cn(!first && 'border-hairline border-t')}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${s.label}: ${text}`}
        accessibilityHint="Edit or forget this instruction"
        onPress={onPress}
        onLongPress={onLongPress}
        className={cn('-mx-2 my-1 flex-row items-start gap-3 px-2 py-2.5', rowPress)}
      >
        <View className="size-8 items-center justify-center rounded-lg" style={{ backgroundColor: s.tint }}>
          <Icon as={s.icon} size={16} color={s.ink} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-meta text-ink-2 font-medium">{s.label}</Text>
          <Text className="text-body mt-0.5">{text}</Text>
        </View>
      </Pressable>
    </View>
  );
}

function GettingToKnow({ name, memories, editor, arrive, onChanged, onError }: {
  name: string;
  memories: Memory[];
  editor: Editor;
  arrive: (m: Memory, body: React.ReactNode) => React.ReactNode;
  onChanged: () => void;
  onError: (e: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const wide = useWide();
  const ordered = KINDS.flatMap((c) => memories.filter((m) => m.category === c));
  const visible = showAll ? ordered : ordered.slice(0, PREVIEW);
  const groups = KINDS.map((c) => [c, visible.filter((m) => m.category === c)] as const).filter(([, ms]) => ms.length > 0);
  return (
    <View>
      <Heading>{`Getting to know ${name || 'your cat'}`}</Heading>
      {ordered.length === 0 ? (
        // Empty: Mocha listening, and what will collect here.
        <View className="mt-3 flex-row items-center gap-3">
          <MochaCat size={36} crop="head" mood="listen" still />
          <Text className="text-body-sm text-ink-2 min-w-0 flex-1">{`Nothing yet. As you chat, what matters about ${name || 'your cat'} collects here.`}</Text>
        </View>
      ) : (
        <Text className="text-body-sm text-ink-2 mt-1">{`The little things you and Mocha have noticed. ${wide ? 'Select' : 'Tap'} one to change or forget it.`}</Text>
      )}
      {ordered.length === 0 ? null : (
        <View className="mt-5 gap-5">
          {groups.map(([c, ms]) => {
            const k = KIND[c as Exclude<MemoryCategory, 'instruction'>];
            return (
              <View key={c} accessibilityRole="list" accessibilityLabel={k.label}>
                <View className="mb-0.5 flex-row items-center gap-2">
                  <Icon as={k.icon} size={15} className="text-ink-2" />
                  <Text className="text-meta text-ink-2 font-medium">{k.label}</Text>
                </View>
                {ms.map((m) =>
                  arrive(
                    m,
                    editor.editing === m.id ? (
                      <View style={indent}>
                        <MemoryEditor m={m} editor={editor} />
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityHint="Edit or forget this memory"
                        onPress={() => editor.start(m)}
                        onLongPress={() => editor.remove(m)}
                        className={cn('-mx-2 px-2 py-1.5', rowPress)}
                      >
                        <Text className="text-body" style={indent}>{m.content}</Text>
                      </Pressable>
                    ),
                  ),
                )}
              </View>
            );
          })}
        </View>
      )}
      {ordered.length > PREVIEW ? (
        <View className="mt-3 items-start">
          <TextButton label={showAll ? 'Show fewer' : `Show all ${ordered.length}`} tone="quiet" onPress={() => setShowAll((v) => !v)} />
        </View>
      ) : null}
      <AddMemory name={name} onChanged={onChanged} onError={onError} />
    </View>
  );
}
// Memories line up with their kind's label, past its icon.
const indent: ViewStyle = { paddingLeft: 23 };

/** "Add a memory": one quiet line until you want it, then a field with Add and Cancel. */
function AddMemory({ name, onChanged, onError }: { name: string; onChanged: () => void; onError: (e: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => {
    setOpen(false);
    setText('');
  };
  const add = async () => {
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      await api.createMemory({ content, category: 'other' });
      close();
      onChanged();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!open)
    return (
      <Button variant="ghost" size="sm" className="-ml-2.5 mt-4 self-start" onPress={() => setOpen(true)}>
        <Icon as={Plus} size={16} className="text-ink-2" />
        <Text className="text-ink-2">Add a memory</Text>
      </Button>
    );
  return (
    <View className="mt-4 gap-2">
      <Input
        value={text}
        onChangeText={setText}
        onSubmitEditing={add}
        onKeyPress={(e) => {
          if (e.nativeEvent.key === 'Escape') close();
        }}
        autoFocus
        placeholder={`Something to remember about ${name || 'your cat'}`}
        returnKeyType="done"
        accessibilityLabel="New memory"
      />
      <View className="flex-row items-center justify-end gap-3">
        <TextButton label="Cancel" tone="quiet" onPress={close} />
        <Button size="sm" onPress={add} disabled={!text.trim() || busy}>
          <Text>Add</Text>
        </Button>
      </View>
    </View>
  );
}

/** Who to call: the rescue, its contact and the vet, each with Call when there is a number. */
function WhoToCall({ contacts }: { contacts: Contact[] }) {
  return (
    <View>
      <Heading>Who to call</Heading>
      {/* Call stays within reach of its number, however wide the column. */}
      <View className="mt-4 gap-4" style={measure}>
        {contacts.map((f) => {
          const call = f.contact ? phoneLink(f.value) : null;
          return (
            <View key={f.key} className="flex-row items-center gap-3">
              <View className="min-w-0 flex-1">
                <Text className="text-meta text-ink-2">{f.label}</Text>
                <Text className={cn('text-body', !f.value && 'text-placeholder')}>{f.value || 'Not added'}</Text>
              </View>
              {call ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onPress={() => Linking.openURL(call)}
                  accessibilityLabel={`Call ${f.key === 'vet' ? 'the vet' : 'your rescue'}`}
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
