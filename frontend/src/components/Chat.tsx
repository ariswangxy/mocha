import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { BookmarkCheck, Check, CircleExclamationPoint, Pencil, RotateCcw, Sparkles } from 'lucide-react-native';
import { MochaCat, MochaFigure, headWidth, useReduceMotion } from './MochaCat';
import { type as typeScale } from '@/theme';
import { transitionName } from '@/lib/motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useWide } from '@/lib/useWide';
import { cn, focusRing } from '@/lib/utils';
import { categoryColor, colors, motion, shadow } from '@/theme';
import type { ProposalData, ProposalItem } from '@/lib/types';

const native = Platform.OS !== 'web';

/**
 * Brings new content in once: it rises `y` px as it fades up, and on the web can come into focus
 * from a light blur. Under reduced motion it only fades, quickly.
 */
export function FadeIn({
  children,
  delay = 0,
  duration = 320,
  y = 8,
  blur = false,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  blur?: boolean;
}) {
  const [v] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: 1,
      duration: reduce ? 160 : duration,
      delay: reduce ? 0 : delay,
      easing: Easing.bezier(...motion.outQuint),
      useNativeDriver: native,
    });
    a.start();
    return () => a.stop();
  }, [v, delay, duration, reduce]);
  const lift = reduce ? 0 : y;
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [lift, 0] }) }],
        ...(blur && !reduce && !native ? { filter: v.interpolate({ inputRange: [0, 1], outputRange: ['blur(4px)', 'blur(0px)'] }) } : null),
      }}
    >
      {children}
    </Animated.View>
  );
}

// Every turn shares one rhythm: 12px above and below, so turns sit 24px apart (twice the gap
// between paragraphs), at the page inset.
const turn = 'my-3 px-6';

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
  // Mocha's head beside what she says, so the conversation reads as hers.
  return (
    <MochaTurn>
      <View className="min-w-0 flex-1 gap-2.5">
        {paragraphs.map((t, i) => (
          <Text key={i} selectable className="text-message">
            {t}
          </Text>
        ))}
        {remembered ? <MemoryMark /> : null}
      </View>
    </MochaTurn>
  );
}

/** Her reply avatar's visible height: 40px on desktop, 32px on phones. */
const AVATAR = { wide: 40, phone: 32 } as const;
/** Desktop: the text column starts 38px in (where it always has), 12px past her head. */
const DESKTOP_SLOT = 26;

/**
 * Where her head sits beside a turn: 12px from the text, centred on the first line. On desktop
 * the slot keeps the text where it has always been, and the larger head reaches out into the
 * turn's inset, so message widths don't change. On phones the slot is her head's width.
 */
function AvatarSlot({ children, size }: { children: React.ReactNode; size: number }) {
  const wide = useWide();
  const line = typeScale.message.lineHeight;
  return (
    <View style={{ width: wide ? DESKTOP_SLOT : headWidth(size), height: line }}>
      <View style={{ position: 'absolute', right: 0, top: (line - size) / 2 }}>{children}</View>
    </View>
  );
}

/** A turn of Mocha's: her head in the gutter, the content beside it, 12px apart. */
export function MochaTurn({ children, mood = 'listen', className }: { children: React.ReactNode; mood?: 'listen' | 'happy'; className?: string }) {
  const size = useWide() ? AVATAR.wide : AVATAR.phone;
  return (
    <View className={cn(turn, 'flex-row gap-3', className)}>
      <AvatarSlot size={size}><MochaFigure height={size} crop="head" mood={mood} still /></AvatarSlot>
      {children}
    </View>
  );
}

/** Desktop: the 38px gutter beside her head (slot + 12), for things that hang under her words. */
const GUTTER = 'ml-[38px]';

/**
 * A quiet line under a reply that saved something to the cat's memory. It opens the profile,
 * where memories are listed and can be forgotten.
 */
function MemoryMark() {
  const wide = useWide();
  // The bookmark settles in just after the reply: something was kept. Reduced motion: it's there.
  const [v] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) return v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 420, delay: 360, easing: Easing.bezier(...motion.outQuint), useNativeDriver: native });
    a.start();
    return () => a.stop();
  }, [v, reduce]);
  const mark = {
    opacity: v,
    transform: [
      { scale: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.5, 1.08, 1] }) },
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-3, 0] }) },
    ],
  };
  const words = { opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] }) };
  return (
    <Pressable
      onPress={() => router.push(wide ? '/pet' : '/profile')}
      accessibilityRole="button"
      accessibilityLabel="Saved to memory. Open profile and memory"
      className={cn(
        '-mx-2 -my-1 min-h-9 flex-row items-center gap-1.5 self-start rounded-full px-2 active:bg-pressed',
        Platform.select({ web: 'hover:bg-hover transition-colors' }),
        focusRing
      )}
    >
      <Animated.View style={mark}>
        <Icon as={BookmarkCheck} size={14} strokeWidth={1.75} className="text-ink-2" />
      </Animated.View>
      <Animated.View style={words}>
        <Text className="text-caption text-ink-2 font-medium">Saved to memory</Text>
      </Animated.View>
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
  const wide = useWide();
  return (
    <View className={cn(turn, 'items-end')} accessibilityLiveRegion="polite">
      <View className="bg-secondary max-w-[80%] rounded-xl px-3.5 py-2 opacity-70">
        <Text selectable className="text-message">
          {text}
        </Text>
      </View>
      {/* What went wrong and what to do, left-aligned in a column that ends with the bubble. */}
      <View className="mt-1.5 w-full max-w-[440px] items-start">
        <View className="flex-row items-start gap-1.5">
          <Icon as={CircleExclamationPoint} size={14} className="text-destructive mt-0.5" />
          <Text className="text-meta text-ink-2 flex-1">
            <Text className="text-meta text-destructive font-medium">Not sent. </Text>
            {reason}
          </Text>
        </View>
        <View className="-ml-1 flex-row items-center gap-x-1">
          <InlineAction label="Retry" icon={RotateCcw} onPress={onRetry} />
          <InlineAction label="Edit" icon={Pencil} onPress={onEdit} />
        </View>
        {/* The one line here that must be read: at full ink, and it is the way to the rescue. */}
        <Pressable
          onPress={() => (rescueCall ? Linking.openURL(rescueCall) : router.push(wide ? '/pet' : '/profile'))}
          accessibilityRole={rescueCall ? 'link' : 'button'}
          className={cn(
            '-mx-1.5 rounded-md px-1.5 py-1 active:bg-pressed',
            Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
            focusRing
          )}
        >
          <Text className="text-meta font-medium">
            If {catName || 'your cat'} seems unwell, <Text className="text-meta font-medium underline">{rescueCall ? 'call your rescue' : 'contact your rescue'}</Text> or a vet now.
          </Text>
        </Pressable>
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
  // Decided here and now, not on an earlier visit: that's the moment Mocha gets to be pleased.
  const [seenPending] = useState(data.status === 'pending');
  const wide = useWide();
  if (data.status !== 'pending') return <ProposalReceipt data={data} fresh={seenPending} />;
  const one = data.items.length === 1;
  const approveLabel = one ? data.items[0].verb : data.items.length === 2 ? 'Add both' : `Add all ${data.items.length}`;
  if (wide) return <ProposalRow data={data} busy={busy} onDecide={onDecide} approveLabel={approveLabel} />;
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
          <Text>{approveLabel}</Text>
        </Button>
        <Button variant="ghost" size="sm" onPress={() => onDecide(false)} disabled={busy}>
          <Text className="text-ink-2">Not now</Text>
        </Button>
      </View>
    </SuggestionCard>
  );
}

/**
 * Desktop: Mocha's suggestion as one slim row under her words: "Mocha suggests" in caramel, each
 * item as its title and detail, then Not now and the action on the right. A hairline border, no
 * drop, no icon: the caramel sparkle is the only colour.
 */
function ProposalRow({ data, busy, onDecide, approveLabel }: { data: ProposalData; busy: boolean; onDecide: (approve: boolean) => void; approveLabel: string }) {
  const one = data.items.length === 1;
  return (
    <View className="my-3 px-6">
      <View className={cn(GUTTER, 'border-border flex-row items-center gap-3 rounded-xl border px-4 py-3')} accessibilityLabel="Mocha suggests">
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-1">
            <Icon as={Sparkles} size={11} strokeWidth={2} className="text-magnet" />
            <Text className="text-caption text-magnet-ink font-medium">Mocha suggests</Text>
          </View>
          {data.items.map((item, i) => (
            <Text key={i} className="text-body-sm font-medium">
              {item.title}
              <Text className="text-meta text-ink-2"> · {one ? item.detail : `${item.verb} · ${item.detail}`}</Text>
            </Text>
          ))}
        </View>
        <Button variant="ghost" size="sm" onPress={() => onDecide(false)} disabled={busy}>
          <Text className="text-ink-2">Not now</Text>
        </Button>
        <Button size="sm" onPress={() => onDecide(true)} disabled={busy}>
          <Text>{approveLabel}</Text>
        </Button>
      </View>
    </View>
  );
}

/**
 * Mocha's suggestion: a white card with a border and a soft drop, marked by a small caramel dot
 * (the one place the caramel appears). It fades in once.
 */
function SuggestionCard({ children }: { children: React.ReactNode }) {
  return (
    <View className="mx-6 my-3 max-w-[460px] self-start">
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

function ProposalReceipt({ data, fresh }: { data: ProposalData; fresh: boolean }) {
  const wide = useWide();
  const stamp = STAMP[data.status];
  const landed = fresh && data.items.some((it) => it.status === 'done');
  const lines = (
    <View className={cn('gap-1.5', landed && 'flex-1')}>
      {data.items.map((item, i) => (
        <ReceiptLine key={i} item={item} stamp={stamp} pop={fresh} />
      ))}
    </View>
  );
  if (wide) {
    // Desktop: in Mocha's turn; when something landed she's pleased about it.
    return (
      <FadeIn>
        {landed ? <MochaTurn mood="happy">{lines}</MochaTurn> : <View className={cn('my-3 px-6')}><View className={GUTTER}>{lines}</View></View>}
      </FadeIn>
    );
  }
  return (
    <FadeIn>
      {landed ? (
        <View className="my-3 flex-row items-center gap-2 pl-4 pr-6">
          <MochaCat size={36} crop="head" mood="happy" />
          {lines}
        </View>
      ) : (
        <View className="my-3 px-6">{lines}</View>
      )}
    </FadeIn>
  );
}

/** The check lands like a stamp: a quick press from small to full size. Reduced motion: it's just there. */
function Stamp({ children, pop }: { children: React.ReactNode; pop: boolean }) {
  const [s] = useState(() => new Animated.Value(pop ? 0.4 : 1));
  useEffect(() => {
    if (!pop) return;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return s.setValue(1);
      Animated.timing(s, { toValue: 1, duration: 360, delay: 120, easing: Easing.bezier(0.34, 1.56, 0.64, 1), useNativeDriver: native }).start();
    });
  }, [pop, s]);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

function ReceiptLine({ item, stamp, pop }: { item: ProposalItem; stamp?: string; pop: boolean }) {
  if (item.status === 'done') {
    return (
      <View className="flex-row items-start gap-2">
        <Stamp pop={pop}>
          <View className="bg-success mt-px size-[18px] items-center justify-center rounded-full">
            <Icon as={Check} size={11} strokeWidth={3} className="text-primary-foreground" />
          </View>
        </Stamp>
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

/**
 * The paper note and its magnet. It drops onto the door once, `delay` ms after it mounts (its
 * space is held meanwhile), and the magnet snaps on. Reduced motion: it's simply there.
 */
export function PinnedNote({ children, style, pin = 'magnet', accessibilityLabel, delay = 0 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pin?: 'magnet' | 'rescue'; accessibilityLabel?: string; delay?: number }) {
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
        Animated.delay(delay),
        Animated.timing(drop, { toValue: 1, duration: 420, easing: Easing.bezier(...motion.outQuint), useNativeDriver: native }),
        Animated.timing(snap, { toValue: 1, duration: 220, easing: Easing.bezier(...motion.outQuint), useNativeDriver: native }),
      ]).start();
    });
    return () => {
      cancelled = true;
    };
  }, [drop, snap, delay]);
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

/** Mocha is thinking: her head tilted, eyes up, beside three dots breathing in turn. */
export function TypingDots() {
  const wide = useWide();
  const dots = [useRef(new Animated.Value(0.25)).current, useRef(new Animated.Value(0.25)).current, useRef(new Animated.Value(0.25)).current];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(d, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
          Animated.timing(d, { toValue: 0.25, duration: 420, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
          Animated.delay((2 - i) * 160),
        ]),
      ),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FadeIn duration={240} y={4}>
      <View className={cn(turn, 'flex-row gap-3')} accessibilityLabel="Mocha is thinking" accessibilityLiveRegion="polite">
        {/* Her reply avatar's spot. Shares the welcome cat's name: on the first send she shrinks down into it. */}
        <AvatarSlot size={wide ? AVATAR.wide : AVATAR.phone}>
          <View ref={transitionName('mocha')}>
            <MochaFigure height={wide ? AVATAR.wide : AVATAR.phone} crop="head" mood="think" />
          </View>
        </AvatarSlot>
        <View className="flex-row items-center gap-1.5 px-1" style={{ height: typeScale.message.lineHeight }}>
          {dots.map((d, i) => (
            <Animated.View key={i} style={[pinStyles.dot, { opacity: d }]} />
          ))}
        </View>
      </View>
    </FadeIn>
  );
}

/**
 * The empty conversation's welcome: the mark, a greeting by the clock and one personal question,
 * centred, with the composer and the prompts under it (see the chat screen). It goes once anything
 * is sent.
 */
export function Intro({ petName, listening, look }: { petName?: string; listening?: boolean; look?: number | null }) {
  const wide = useWide();
  const name = petName?.trim();
  const title = name ? `How’s ${name} doing today?` : 'How can I help with your foster?';
  // The entrance, in order: Mocha settles onto the page, then the question; the chat screen
  // brings the composer and the prompts in after them (WELCOME_BEATS).
  return (
    <View className="items-center px-6">
      <FadeIn duration={620} y={14}>
        {/* While you type she looks down at what you're writing; on a suggestion, toward it. */}
        <View ref={transitionName('mocha')}>
          <MochaFigure height={128} mood={listening || look != null ? 'listen' : 'idle'} look={look ?? 0} greet />
        </View>
      </FadeIn>
      <FadeIn delay={WELCOME_BEATS.question} duration={480}>
        <Text role="heading" aria-level={2} className="text-hero mt-3 text-center font-semibold">{title}</Text>
      </FadeIn>
    </View>
  );
}

/** A suggested prompt: a short `label` on the chip, the full `text` it sends. */
export type Prompt = { label: string; text: string; icon: typeof Check };

/**
 * The suggested prompts. `onLook` reports where the one under the pointer or keyboard focus sits,
 * from -1 (left) to 1 (right), or null when none is, so Mocha can look at it.
 */
export function Suggestions({ options, onPick, disabled, once, onLook }: { options: Prompt[]; onPick: (t: string) => void; disabled?: boolean; once?: boolean; onLook?: (x: number | null) => void }) {
  const [picked, setPicked] = useState(false);
  const wide = useWide();
  const off = disabled || (once && picked);
  if (!options.length) return null;
  return (
    <View className={cn('flex-row flex-wrap justify-center px-6', wide ? 'gap-1' : 'gap-2')}>
      {options.slice(0, 3).map(({ label, text: t, icon }, i, shown) => (
        <FadeIn key={t} delay={WELCOME_BEATS.prompts + i * 60} duration={420} y={6}>
          <Prompt label={label} text={t} icon={icon} light={wide} off={off} onLook={(on) => onLook?.(on ? (shown.length > 1 ? (2 * i) / (shown.length - 1) - 1 : 0) : null)} onPress={() => {
            if (off) return;
            setPicked(true);
            onPick(t);
          }} />
        </FadeIn>
      ))}
    </View>
  );
}

/** When each part of the welcome arrives (ms): one sequence, under 800ms end to end. */
export const WELCOME_BEATS = { question: 140, composer: 220, prompts: 300 } as const;

/**
 * One suggested prompt: a cocoa icon that says what it's about, and the words. On hover the chip
 * stays put (so it never slides out from under the pointer): its border warms, a soft shadow
 * gathers under it and the icon leans in. Pressing settles it to 0.98.
 */
function Prompt({ label, text, icon, light, off, onPress, onLook }: { label: string; text: string; icon: typeof Check; light?: boolean; off?: boolean; onPress: () => void; onLook?: (on: boolean) => void }) {
  const [hover, setHover] = useState(false);
  if (light) {
    // Desktop: a lightweight label, no border; a soft fill under the pointer, the icon leaning in.
    return (
      <Pressable
        onPress={onPress}
        onHoverIn={() => onLook?.(true)}
        onHoverOut={() => onLook?.(false)}
        onFocus={() => onLook?.(true)}
        onBlur={() => onLook?.(false)}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={`Sends: ${text}`}
        className={cn(
          'group h-8 flex-row items-center gap-1.5 rounded-lg px-2.5 active:bg-pressed',
          Platform.select({ web: 'hover:bg-hover transition-colors duration-150' }),
          off && 'opacity-45',
          focusRing
        )}
      >
        <Icon as={icon} size={14} strokeWidth={1.75} className={cn('text-ink-2', Platform.select({ web: 'transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110' }))} />
        <Text className="text-meta text-ink-2 group-hover:text-foreground">{label}</Text>
      </Pressable>
    );
  }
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
        Platform.select({ web: 'hover:border-brand/30 transition-[border-color,box-shadow,transform,background-color] duration-200 ease-out' }),
        off && 'opacity-45',
        focusRing
      )}
      style={{ boxShadow: hover && !off ? shadow.lift : '0px 0px 0px 0px rgba(36, 36, 36, 0)' }}
    >
      <Icon
        as={icon}
        size={15}
        strokeWidth={1.75}
        className={cn('text-brand', Platform.select({ web: 'transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110' }))}
      />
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
