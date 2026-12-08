import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { categoryColor, colors, fonts, motion, paragraphGap, radius, shadow, space, type } from '@/theme';
import type { FeedItem, ProposalData, ProposalItem } from '@/lib/types';
import { focusRing, PillButton, TextButton } from './Form';
import { Caption } from './Type';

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

/** The person's own words: a soft cocoa-tinted bubble on the right. */
export function UserMessage({ text }: { text: string }) {
  return (
    <View style={styles.userRow}>
      <View style={styles.userBubble}>
        <Text style={styles.userText} selectable>{text}</Text>
      </View>
    </View>
  );
}

/** Mocha speaks unboxed, like a note from a friend. */
export function AssistantMessage({ text }: { text: string }) {
  // Blank lines become paragraph gaps rather than a full empty line.
  const paragraphs = text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  return (
    <View style={styles.assistantRow}>
      {paragraphs.map((t, i) => (
        <Text key={i} selectable style={[styles.message, i > 0 && styles.paragraph]}>{t}</Text>
      ))}
    </View>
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
    <View style={styles.userRow} accessibilityLiveRegion="polite">
      <View style={[styles.userBubble, styles.userBubbleFailed]}>
        <Text style={styles.userText} selectable>{text}</Text>
      </View>
      <View style={styles.failedMeta}>
        <Feather name="alert-circle" size={14} color={colors.danger} />
        <Caption style={styles.failedLabel}>Not sent</Caption>
        <InlineAction label="Retry" onPress={onRetry} />
        <InlineAction label="Edit" onPress={onEdit} />
      </View>
      <Caption style={styles.failedReason}>{reason}</Caption>
      {/* The safety line is the one thing here that must be read: full ink, readable size. */}
      <Text style={styles.failedSafety}>
        If {catName || 'your cat'} seems unwell, don’t wait for Mocha: call your rescue or a vet.
      </Text>
      {rescueCall ? (
        <InlineAction label="Call your rescue" onPress={() => Linking.openURL(rescueCall)} />
      ) : (
        <InlineAction label="Your rescue’s contact details" onPress={() => router.push('/profile')} />
      )}
    </View>
  );
}

function InlineAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      style={({ hovered, pressed, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.inlineAction,
        (hovered || pressed) && { opacity: 0.6 },
        focusRing(focused),
      ]}
    >
      <Caption style={styles.inlineActionText}>{label}</Caption>
    </Pressable>
  );
}

export function Notice({ text, tone = 'quiet' }: { text: string; tone?: 'quiet' | 'error' }) {
  return (
    <View style={styles.noticeRow} accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined}>
      <View style={[styles.noticeDot, tone === 'error' && { backgroundColor: colors.danger }]} />
      <Caption style={[styles.noticeText, tone === 'error' && { color: colors.danger }]}>{text}</Caption>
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
    <PinnedNote accessibilityLabel="Mocha suggests">
      {data.items.map((item, i) => (
        <View key={i} style={[styles.noteItem, hang && styles.noteItemHang, i > 0 && styles.noteItemBorder]}>
          {/* A hanging category dot: titles line up whether or not an item has one. */}
          {item.category ? <View style={[styles.catDot, styles.hangingDot, { backgroundColor: categoryColor[item.category] }]} /> : null}
          <Text style={styles.noteTitle}>{item.title}</Text>
          <Caption style={styles.noteDetail}>{one ? item.detail : `${item.verb} · ${item.detail}`}</Caption>
        </View>
      ))}
      <View style={styles.noteActions}>
        <PillButton label={one ? data.items[0].verb : data.items.length === 2 ? 'Add both' : `Add all ${data.items.length}`} size="sm" onPress={() => onDecide(true)} disabled={busy} />
        <TextButton label="Not now" onPress={() => onDecide(false)} disabled={busy} />
      </View>
    </PinnedNote>
  );
}

function ProposalReceipt({ data }: { data: ProposalData }) {
  const stamp = STAMP[data.status];
  return (
    <FadeIn>
      <View style={styles.receipts}>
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
      <View style={styles.receipt}>
        <View style={styles.check}><Feather name="check" size={11} color={colors.onAccent} /></View>
        <Text style={styles.receiptText}>
          <Text style={styles.receiptStrong}>{DONE[item.verb] ?? 'Done'}</Text> · {item.title}
          {item.detail ? <Text style={styles.receiptDetail}> · {item.detail}</Text> : null}
        </Text>
      </View>
    );
  }
  if (item.status === 'failed') {
    return (
      <View style={styles.receipt}>
        <Feather name="alert-circle" size={15} color={colors.danger} />
        <Text style={[styles.receiptText, { color: colors.danger }]}>
          Couldn’t do “{item.title}”{item.error ? `. ${item.error}` : ''}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.receipt}>
      <Text style={styles.stamp}>{stamp ?? 'Not added'}</Text>
      <Text style={[styles.receiptText, { color: colors.ink2 }]}>{item.title}</Text>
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
    <Animated.View style={[styles.noteWrap, style, { opacity: drop, transform: [{ translateY }, { rotate }] }]}>
      <View style={styles.note} accessibilityLabel={accessibilityLabel}>{children}</View>
      <Animated.View style={[styles.magnet, pin === 'rescue' && styles.rescuePin, { transform: [{ scale }] }]} />
    </Animated.View>
  );
}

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
    <View style={[styles.assistantRow, styles.typing]} accessibilityLabel="Mocha is thinking">
      {dots.map((d, i) => (
        <Animated.View key={i} style={[styles.typingDot, { opacity: d }]} />
      ))}
    </View>
  );
}

/**
 * The start of a conversation: a short, personal question and one line of reassurance. In the
 * demo a quiet label says the cat is a sample. Below it, up to three things to say, as plain
 * rows with an arrow. On a fresh account those are the onboarding replies, and the first tap
 * wins, so a double tap can't send twice.
 */
export function Intro({
  petName,
  demo,
  options = [],
  onPick,
  disabled,
  once,
  large,
}: {
  petName?: string;
  demo?: boolean;
  options?: string[];
  onPick?: (text: string) => void;
  disabled?: boolean;
  once?: boolean;
  large?: boolean;
}) {
  const [picked, setPicked] = useState(false);
  const choose = (t: string) => {
    if (disabled || (once && picked)) return;
    setPicked(true);
    onPick?.(t);
  };
  const name = petName?.trim();
  return (
    <View style={[styles.intro, large && styles.introLarge]}>
      <FadeIn>
        {demo ? (
          <Text style={styles.demoLabel}>Demo · {name ? `${name} is a sample foster kitten` : 'a sample foster kitten'}</Text>
        ) : null}
        <Text style={styles.introTitle} accessibilityRole="header">
          {name ? `How’s ${name} doing today?` : 'How can I help with your foster?'}
        </Text>
        <Text style={styles.introBody}>I’m here for the little questions and the big worries.</Text>
      </FadeIn>
      {options.length ? (
        <FadeIn delay={160}>
          <View style={styles.options}>
            {options.slice(0, 3).map((t, i) => (
              <Pressable
                key={t}
                onPress={() => choose(t)}
                disabled={disabled || (once && picked)}
                accessibilityRole="button"
                style={({ hovered, pressed, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
                  styles.option,
                  i > 0 && styles.optionDivider,
                  (hovered || pressed) && styles.optionHover,
                  (disabled || (once && picked)) && { opacity: 0.45 },
                  focusRing(focused),
                ]}
              >
                <Text style={styles.optionText}>{t}</Text>
                <Feather name="arrow-up-right" size={16} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        </FadeIn>
      ) : null}
    </View>
  );
}

export function feedKey(item: FeedItem) {
  return String(item.id);
}

const styles = StyleSheet.create({
  // One rhythm for every turn: 10px above and below, so turns sit 20px apart.
  userRow: { alignItems: 'flex-end', paddingHorizontal: space.lg, marginVertical: 10 },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  userText: { fontFamily: fonts.sans, ...type.message, color: colors.ink },
  userBubbleFailed: { opacity: 0.75 },
  failedMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  failedLabel: { fontFamily: fonts.sansMedium, color: colors.ink },
  failedReason: { color: colors.ink2, maxWidth: 440, marginTop: 4, textAlign: 'right' },
  failedSafety: { fontFamily: fonts.sansMedium, ...type.bodySm, color: colors.ink, maxWidth: 440, marginTop: 6, marginBottom: 2, textAlign: 'right' },
  inlineAction: { paddingHorizontal: 2, paddingVertical: 2, borderRadius: 4 },
  inlineActionText: { fontFamily: fonts.sansMedium, color: colors.ink, textDecorationLine: 'underline' },
  assistantRow: { paddingHorizontal: space.lg, paddingRight: space.xl, marginVertical: 10, maxWidth: 680 },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.lg, marginVertical: 4 },
  noticeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.muted },
  noticeText: { flex: 1, color: colors.ink2 },
  // The note: paper on the door, held by the magnet at its top edge.
  noteWrap: { marginHorizontal: space.lg, marginTop: space.md + 4, marginBottom: space.sm, maxWidth: 460, alignSelf: 'flex-start' },
  note: { backgroundColor: colors.surface, borderRadius: radius.note, boxShadow: shadow.note, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 16 },
  magnet: {
    position: 'absolute',
    top: -10,
    alignSelf: 'center',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.magnet,
    boxShadow: shadow.magnet,
  },
  noteItem: { paddingVertical: 8 },
  noteItemHang: { paddingLeft: 16 },
  hangingDot: { position: 'absolute', left: 0, top: 17 },
  rescuePin: { width: 16, height: 16, borderRadius: 8, top: -7, backgroundColor: colors.ink },
  noteItemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  noteTitle: { flexShrink: 1, fontFamily: fonts.sansBold, ...type.section, color: colors.ink },
  message: { fontFamily: fonts.sans, ...type.message, color: colors.ink },
  paragraph: { marginTop: paragraphGap },
  noteDetail: { ...type.secondary, marginTop: 2 },
  noteActions: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: 12 },
  // Receipts: what the note left behind.
  receipts: { paddingHorizontal: space.lg, marginVertical: space.sm, gap: 6 },
  receipt: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  check: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  receiptText: { flex: 1, fontFamily: fonts.sans, ...type.secondary, color: colors.ink },
  receiptStrong: { fontFamily: fonts.sansMedium },
  receiptDetail: { color: colors.ink2 },
  stamp: {
    fontFamily: fonts.sansMedium,
    ...type.caption,
    color: colors.ink2,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(107, 87, 73, 0.5)',
    marginTop: 1,
  },
  typing: { flexDirection: 'row', gap: 6, paddingVertical: 12 },
  typingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink2 },
  intro: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md, maxWidth: 620 },
  introLarge: { paddingTop: space.xl },
  demoLabel: { fontFamily: fonts.sansMedium, ...type.caption, color: colors.ink2, marginBottom: space.sm },
  introTitle: { fontFamily: fonts.voiceBold, ...type.hero, color: colors.ink },
  introBody: { fontFamily: fonts.sans, ...type.message, color: colors.ink2, marginTop: 6 },
  // Suggestions: plain rows, an arrow on the right, a hairline between. No pills.
  options: { marginTop: space.lg, maxWidth: 520 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.field },
  optionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  optionHover: { backgroundColor: colors.hover },
  optionText: { flex: 1, fontFamily: fonts.sans, ...type.bodySm, color: colors.ink },
});
