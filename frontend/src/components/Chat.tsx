import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { ArrowUpRight, BookmarkCheck, Check, CircleExclamationPoint, Pencil, Phone, RotateCcw, Sparkles } from 'lucide-react-native';
import { BrandMark } from './BrandMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn, focusRing } from '@/lib/utils';
import { categoryColor, colors, motion, shadow } from '@/theme';
import type { ProposalData, ProposalItem } from '@/lib/types';

const native = Platform.OS !== 'web';

/** Fades and lifts new content in, once. */
export function FadeIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 320, delay, easing: Easing.bezier(...motion.decelerate), useNativeDriver: native }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View style={{ opacity: v, transform: [{ translateY }] }}>{children}</Animated.View>;
}

// Every turn shares one rhythm: 10px above and below, so turns sit 20px apart, at the page inset.
const turn = 'my-2 px-6';

/** The person's own words: a soft accent bubble on the right, its tail corner tucked in. */
export function UserMessage({ text }: { text: string }) {
  return (
    <View className={cn(turn, 'items-end')}>
      <View className="bg-secondary max-w-[80%] rounded-xl px-3.5 py-2">
        <Text selectable className="text-message">
          {text}
        </Text>
      </View>
    </View>
  );
}

/** Mocha speaks unboxed, like a note from a friend: reading width, paragraphs 12px apart. */
export function AssistantMessage({ text, remembered }: { text: string; remembered?: boolean }) {
  // Blank lines become paragraph gaps rather than a full empty line.
  const paragraphs = text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  return (
    <View className={cn(turn, 'gap-2.5')}>
      {paragraphs.map((t, i) => (
        <Text key={i} selectable className="text-message">
          {t}
        </Text>
      ))}
      {remembered ? <MemoryMark /> : null}
    </View>
  );
}

/**
 * A quiet line under a reply that saved something to the cat's memory. It opens the profile,
 * where memories are listed and can be forgotten.
 */
function MemoryMark() {
  return (
    <Pressable
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel="Saved to memory. Open profile and memory"
      className={cn(
        '-mx-2 -my-1 min-h-9 flex-row items-center gap-1.5 self-start rounded-full px-2 active:bg-pressed',
        Platform.select({ web: 'hover:bg-hover transition-colors' }),
        focusRing
      )}
    >
      <Icon as={BookmarkCheck} size={14} strokeWidth={1.75} className="text-ink-2" />
      <Text className="text-caption text-ink-2 font-medium">Saved to memory</Text>
    </Pressable>
  );
}

/** A small text action with an icon, 44px to touch: Retry, Edit, Call. */
function InlineAction({ label, icon, onPress }: { label: string; icon: typeof Check; onPress: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="-mx-1 gap-1.5 px-2.5" onPress={onPress}>
      <Icon as={icon} size={14} strokeWidth={2} className="text-foreground" />
      <Text className="text-meta">{label}</Text>
    </Button>
  );
}

/**
 * A message that didn't reach Mocha. It stays where the person wrote it, with what went wrong
 * and a way forward, and a reminder that a worry about the cat shouldn't wait on the app.
 */
export function FailedMessage({
  text,
  reason,
  catName,
  rescueCall,
  onRetry,
  onEdit,
}: {
  text: string;
  reason: string;
  catName?: string;
  rescueCall?: string | null;
  onRetry: () => void;
  onEdit: () => void;
}) {
  return (
    <View className={cn(turn, 'items-end')} accessibilityLiveRegion="polite">
      <View className="bg-secondary max-w-[80%] rounded-xl px-3.5 py-2 opacity-70">
        <Text selectable className="text-message">
          {text}
        </Text>
      </View>
      {/* What went wrong and what to do, left-aligned in a column that ends with the bubble. */}
      <View className="mt-1.5 w-full max-w-[440px] items-start gap-1">
        <View className="flex-row items-start gap-1.5">
          <Icon as={CircleExclamationPoint} size={14} className="text-destructive mt-0.5" />
          <Text className="text-meta text-ink-2 flex-1">
            <Text className="text-meta text-destructive font-medium">Not sent. </Text>
            {reason}
          </Text>
        </View>
        <View className="-ml-1 flex-row flex-wrap items-center gap-x-1">
          <InlineAction label="Retry" icon={RotateCcw} onPress={onRetry} />
          <InlineAction label="Edit" icon={Pencil} onPress={onEdit} />
          {rescueCall ? (
            <InlineAction label="Call rescue" icon={Phone} onPress={() => Linking.openURL(rescueCall)} />
          ) : (
            <InlineAction label="Rescue contact" icon={Phone} onPress={() => router.push('/profile')} />
          )}
        </View>
        {/* The one line here that must be read: kept, at full ink. */}
        <Text className="text-meta font-medium">If {catName || 'your cat'} seems unwell, call your rescue or a vet now.</Text>
      </View>
    </View>
  );
}

/** A one-line status in the conversation (and on other screens): quiet by default, brick for errors. */
export function Notice({ text, tone = 'quiet' }: { text: string; tone?: 'quiet' | 'error' }) {
  const error = tone === 'error';
  return (
    <View className="my-1 flex-row items-center gap-2 px-6" accessibilityLiveRegion={error ? 'polite' : undefined} role={error ? 'alert' : undefined}>
      {error ? (
        <Icon as={CircleExclamationPoint} size={14} className="text-destructive" />
      ) : (
        <View className="bg-placeholder size-[5px] rounded-full" />
      )}
      <Text className={cn('text-meta flex-1', error ? 'text-destructive' : 'text-ink-2')}>{text}</Text>
    </View>
  );
}

/** What each verb becomes once it has happened: the receipt left on the door. */
const DONE: Record<string, string> = {
  'Add to calendar': 'Added to the calendar',
  'Update event': 'Event updated',
  'Delete event': 'Event deleted',
  'Add task': 'Added to tasks',
  'Mark done': 'Marked done',
  'Mark not done': 'Marked not done',
  'Update task': 'Task updated',
  'Delete task': 'Task deleted',
};

const STAMP: Partial<Record<ProposalData['status'], string>> = { declined: 'Not added', dismissed: 'Skipped', expired: 'Expired' };

/**
 * Mocha's suggestion: a paper note held to the door by the caramel magnet (the one place the
 * caramel appears). Once decided it never vanishes: it settles into a receipt line, or a
 * stamped line when it was skipped or turned down.
 */
export function ProposalCard({ data, busy, onDecide }: { data: ProposalData; busy: boolean; onDecide: (approve: boolean) => void }) {
  if (data.status !== 'pending') return <ProposalReceipt data={data} />;
  const one = data.items.length === 1;
  const hang = data.items.some((it) => it.category);
  return (
    <SuggestionCard>
      {data.items.map((item, i) => (
        <View key={i} className={cn('py-2', hang && 'pl-4', i > 0 && 'border-hairline border-t')}>
          {/* A hanging category dot: titles line up whether or not an item has one. */}
          {item.category ? (
            <View className="absolute left-0 top-[15px] size-2 rounded-full" style={{ backgroundColor: categoryColor[item.category] }} />
          ) : null}
          <Text className="text-body font-semibold">{item.title}</Text>
          <Text className="text-meta text-ink-2 mt-0.5">{one ? item.detail : `${item.verb} · ${item.detail}`}</Text>
        </View>
      ))}
      <View className="mt-3 flex-row items-center gap-2">
        <Button size="sm" onPress={() => onDecide(true)} disabled={busy}>
          <Text>{one ? data.items[0].verb : data.items.length === 2 ? 'Add both' : `Add all ${data.items.length}`}</Text>
        </Button>
        <Button variant="ghost" size="sm" onPress={() => onDecide(false)} disabled={busy}>
          <Text className="text-ink-2">Not now</Text>
        </Button>
      </View>
    </SuggestionCard>
  );
}

/**
 * Mocha's suggestion: a white card with a border and a soft drop, marked by a small caramel dot
 * (the one place the caramel appears). It fades in once.
 */
function SuggestionCard({ children }: { children: React.ReactNode }) {
  return (
    <View className="mx-6 my-2 max-w-[460px] self-start">
      <View className="bg-card border-border rounded-lg border px-4 pb-3 pt-3" style={{ boxShadow: shadow.note }} accessibilityLabel="Mocha suggests">
        <View className="mb-1 flex-row items-center gap-1.5">
          <Icon as={Sparkles} size={12} strokeWidth={2} className="text-magnet" />
          <Text className="text-caption text-magnet-ink font-medium">Mocha suggests</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

function ProposalReceipt({ data }: { data: ProposalData }) {
  const stamp = STAMP[data.status];
  return (
    <FadeIn>
      <View className="my-2 gap-1.5 px-6">
        {data.items.map((item, i) => (
          <ReceiptLine key={i} item={item} stamp={stamp} />
        ))}
      </View>
    </FadeIn>
  );
}

function ReceiptLine({ item, stamp }: { item: ProposalItem; stamp?: string }) {
  if (item.status === 'done') {
    return (
      <View className="flex-row items-start gap-2">
        <View className="bg-success mt-px size-[18px] items-center justify-center rounded-full">
          <Icon as={Check} size={11} strokeWidth={3} className="text-primary-foreground" />
        </View>
        <Text className="text-meta flex-1">
          <Text className="text-meta font-medium">{DONE[item.verb] ?? 'Done'}</Text> · {item.title}
          {item.detail ? <Text className="text-meta text-ink-2"> · {item.detail}</Text> : null}
        </Text>
      </View>
    );
  }
  if (item.status === 'failed') {
    return (
      <View className="flex-row items-start gap-2">
        <Icon as={CircleExclamationPoint} size={15} className="text-destructive mt-px" />
        <Text className="text-meta text-destructive flex-1">
          Couldn’t do “{item.title}”{item.error ? `. ${item.error}` : ''}
        </Text>
      </View>
    );
  }
  return (
    <View className="flex-row items-start gap-2">
      <Badge variant="outline" className="border-ink-2/50 mt-px rounded px-1.5 py-0">
        <Text className="text-ink-2">{stamp ?? 'Not added'}</Text>
      </Badge>
      <Text className="text-meta text-ink-2 flex-1">{item.title}</Text>
    </View>
  );
}

/** The paper note and its magnet. It drops onto the door once, and the magnet snaps on. */
export function PinnedNote({ children, style, pin = 'magnet', accessibilityLabel }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pin?: 'magnet' | 'rescue'; accessibilityLabel?: string }) {
  const [drop] = useState(() => new Animated.Value(0));
  const [snap] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        drop.setValue(1);
        snap.setValue(1);
        return;
      }
      Animated.sequence([
        Animated.timing(drop, { toValue: 1, duration: 420, easing: Easing.bezier(...motion.outQuint), useNativeDriver: native }),
        Animated.timing(snap, { toValue: 1, duration: 220, easing: Easing.bezier(...motion.outQuint), useNativeDriver: native }),
      ]).start();
    });
    return () => {
      cancelled = true;
    };
  }, [drop, snap]);
  const translateY = drop.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] });
  const rotate = drop.interpolate({ inputRange: [0, 1], outputRange: ['-2.2deg', '-0.5deg'] });
  const scale = snap.interpolate({ inputRange: [0, 1], outputRange: [1.35, 1] });
  return (
    <View className="mx-6 mb-2 mt-5 max-w-[460px] self-start" style={style}>
      <Animated.View style={{ opacity: drop, transform: [{ translateY }, { rotate }] }}>
        <View className="bg-card rounded-note px-[22px] pb-4 pt-[22px]" style={{ boxShadow: shadow.note }} accessibilityLabel={accessibilityLabel}>
          {children}
        </View>
        <Animated.View style={[pin === 'rescue' ? pinStyles.rescue : pinStyles.magnet, { transform: [{ scale }] }]} />
      </Animated.View>
    </View>
  );
}

/** Mocha is writing: three dots breathing in turn, in a small paper capsule where the reply will start. */
export function TypingDots() {
  const dots = [useRef(new Animated.Value(0.25)).current, useRef(new Animated.Value(0.25)).current, useRef(new Animated.Value(0.25)).current];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(d, { toValue: 1, duration: 420, useNativeDriver: native }),
          Animated.timing(d, { toValue: 0.25, duration: 420, useNativeDriver: native }),
          Animated.delay((2 - i) * 160),
        ]),
      ),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View className={turn} accessibilityLabel="Mocha is thinking" accessibilityLiveRegion="polite">
      <View className="bg-card border-hairline h-9 flex-row items-center gap-1.5 self-start rounded-full border px-3.5">
        {dots.map((d, i) => (
          <Animated.View key={i} style={[pinStyles.dot, { opacity: d }]} />
        ))}
      </View>
    </View>
  );
}

/**
 * The empty conversation's welcome: the mark, a greeting by the clock and one personal question,
 * centred, with the composer and the prompts under it (see the chat screen). It goes once anything
 * is sent.
 */
export function Intro({ petName }: { petName?: string }) {
  const name = petName?.trim();
  const title = name ? `How’s ${name} doing today?` : 'How can I help with your foster?';
  return (
    <FadeIn>
      <View className="items-center px-6">
        <BrandMark size={44} halo />
        <Text className="text-meta text-brand mt-5 font-medium">{greeting()}</Text>
        <Text role="heading" aria-level={2} className="text-hero mt-1 text-center font-semibold">{title}</Text>
      </View>
    </FadeIn>
  );
}

/**
 * Things to say, as compact chips that send when pressed: the onboarding replies on a fresh
 * account (the first tap wins, so a double tap can't send twice), the demo prompts until the first
 * message.
 */
/** "Good morning" and so on, by the device's clock: the welcome says hello like a person would. */
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** A suggested prompt: a short `label` on the chip, the full `text` it sends. */
export type Prompt = { label: string; text: string; icon: typeof Check };

export function Suggestions({ options, onPick, disabled, once }: { options: Prompt[]; onPick: (t: string) => void; disabled?: boolean; once?: boolean }) {
  const [picked, setPicked] = useState(false);
  const off = disabled || (once && picked);
  if (!options.length) return null;
  return (
    <FadeIn delay={120}>
      <View className="flex-row flex-wrap justify-center gap-2 px-6">
        {options.slice(0, 3).map(({ label, text: t, icon }) => (
          <Prompt key={t} label={label} text={t} icon={icon} off={off} onPress={() => {
            if (off) return;
            setPicked(true);
            onPick(t);
          }} />
        ))}
      </View>
    </FadeIn>
  );
}

/**
 * One suggested prompt: a cocoa icon that says what it's about, the words, and on hover a hair of
 * lift, a firmer border and the arrow turning cocoa. Pressing settles it back.
 */
function Prompt({ label, text, icon, off, onPress }: { label: string; text: string; icon: typeof Check; off?: boolean; onPress: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={`Sends: ${text}`}
      className={cn(
        'bg-card border-border group min-h-9 flex-row items-center gap-2 rounded-lg border px-3 py-1.5 active:scale-[0.98] active:bg-well',
        Platform.select({ web: 'hover:border-brand/30 hover:-translate-y-px transition-all duration-150 ease-out' }),
        off && 'opacity-45',
        focusRing
      )}
      style={hover && !off ? { boxShadow: shadow.lift } : undefined}
    >
      <Icon as={icon} size={15} strokeWidth={1.75} className="text-brand" />
      <Text className="text-meta">{label}</Text>
    </Pressable>
  );
}

// Animated views take plain styles: NativeWind's className isn't relied on for Animated components.
const pinStyles = StyleSheet.create({
  magnet: { position: 'absolute', top: -10, alignSelf: 'center', width: 22, height: 22, borderRadius: 11, backgroundColor: colors.magnet, boxShadow: shadow.magnet },
  rescue: { position: 'absolute', top: -7, alignSelf: 'center', width: 16, height: 16, borderRadius: 8, backgroundColor: colors.ink, boxShadow: shadow.magnet },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink2 },
});
