import { useEffect, useRef, useState } from 'react';
import { Animated, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { categoryColor, colors, fonts, radius, shadow, space, type } from '@/theme';
import type { FeedItem, ProposalData } from '@/lib/types';
import { PillButton } from './Form';
import { Caption, Serif } from './Type';

/** Fades and lifts new content in, once. */
export function FadeIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 320, delay, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View style={{ opacity: v, transform: [{ translateY }] }}>{children}</Animated.View>;
}

export function UserMessage({ text }: { text: string }) {
  return (
    <View style={styles.userRow}>
      <View style={styles.userBubble}>
        <Text style={styles.userText} selectable>{text}</Text>
      </View>
    </View>
  );
}

/** The companion speaks in serif, unboxed, like a letter. */
export function AssistantMessage({ text }: { text: string }) {
  return (
    <View style={styles.assistantRow}>
      <Serif selectable>{text}</Serif>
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
      <Caption style={styles.failedNote}>{reason}</Caption>
      <Caption style={styles.failedNote}>
        If {catName || 'your cat'} seems unwell, don’t wait for Mocha: call your rescue or a vet.
      </Caption>
      {rescueCall ? <InlineAction label="Call your rescue" onPress={() => Linking.openURL(rescueCall)} /> : null}
    </View>
  );
}

function InlineAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      style={({ hovered, pressed }) => [styles.inlineAction, (hovered || pressed) && { opacity: 0.6 }]}
    >
      <Caption style={styles.inlineActionText}>{label}</Caption>
    </Pressable>
  );
}

export function Notice({ text, tone = 'quiet' }: { text: string; tone?: 'quiet' | 'error' }) {
  return (
    <View style={styles.noticeRow}>
      <View style={[styles.noticeDot, tone === 'error' && { backgroundColor: colors.danger }]} />
      <Caption style={[styles.noticeText, tone === 'error' && { color: colors.danger }]}>{text}</Caption>
    </View>
  );
}

const STATUS_LINE: Record<ProposalData['status'], string | null> = {
  pending: null,
  done: 'Done',
  partly_done: 'Partly done',
  declined: 'Not added',
  dismissed: 'Skipped',
  expired: 'Expired',
};

export function ProposalCard({
  data,
  busy,
  onDecide,
}: {
  data: ProposalData;
  busy: boolean;
  onDecide: (approve: boolean) => void;
}) {
  const pending = data.status === 'pending';
  const settled = !pending;
  return (
    <View style={[styles.card, settled && data.status !== 'done' && { opacity: 0.6 }]}>
      {data.items.map((item, i) => (
        <View key={i} style={[styles.cardItem, i > 0 && styles.cardItemBorder]}>
          <View style={[styles.catDot, { backgroundColor: item.category ? categoryColor[item.category] : colors.ink }]} />
          <View style={{ flex: 1 }}>
            <Caption style={styles.verb}>{item.verb}</Caption>
            <Text style={[styles.cardTitle, item.status === 'failed' && { color: colors.danger }]}>{item.title}</Text>
            <Caption>{item.detail}</Caption>
            {item.error ? <Caption style={{ color: colors.danger }}>{item.error}</Caption> : null}
          </View>
          {item.status === 'done' ? <Feather name="check" size={16} color={colors.ink} style={{ marginTop: 18 }} /> : null}
        </View>
      ))}
      <View style={styles.cardFooter}>
        {pending ? (
          <>
            <PillButton label="Not now" variant="secondary" size="sm" onPress={() => onDecide(false)} disabled={busy} />
            <PillButton label={data.items.length > 1 ? `Add all ${data.items.length}` : 'Confirm'} size="sm" onPress={() => onDecide(true)} disabled={busy} />
          </>
        ) : (
          <Caption style={styles.statusLine}>{STATUS_LINE[data.status]}</Caption>
        )}
      </View>
    </View>
  );
}

export function TypingDots() {
  const dots = [useRef(new Animated.Value(0.25)).current, useRef(new Animated.Value(0.25)).current, useRef(new Animated.Value(0.25)).current];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(d, { toValue: 1, duration: 420, useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(d, { toValue: 0.25, duration: 420, useNativeDriver: Platform.OS !== 'web' }),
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

/** First launch: onboarding begins as a conversation, with two quick replies. */
export function Welcome({ onPick, disabled, large }: { onPick: (text: string) => void; disabled: boolean; large?: boolean }) {
  const [picked, setPicked] = useState(false);
  const choose = (t: string) => {
    if (picked || disabled) return;
    setPicked(true);
    onPick(t);
  };
  return (
    <View style={styles.welcome}>
      <FadeIn>
        <Text style={[styles.welcomeTitle, large && styles.welcomeTitleLarge]}>Your first foster.{'\n'}You’re not alone.</Text>
      </FadeIn>
      <FadeIn delay={180}>
        <Serif style={styles.welcomeBody}>
          I'm here for every step: getting ready, the first nervous days, everyday care, and one day, saying goodbye.
        </Serif>
        <Serif style={[styles.welcomeBody, { marginTop: space.md }]}>Where are you right now?</Serif>
      </FadeIn>
      <FadeIn delay={360}>
        <View style={styles.quickReplies}>
          {["I'm preparing for a foster cat", 'My foster cat is already here'].map((t) => (
            <PillButton key={t} label={t} variant="secondary" onPress={() => choose(t)} />
          ))}
        </View>
      </FadeIn>
    </View>
  );
}

/** Demo only: a few things to ask, until the visitor sends their first message. */
export function Suggestions({ items, onPick, disabled }: { items: string[]; onPick: (text: string) => void; disabled: boolean }) {
  return (
    <View style={styles.suggestions}>
      {items.map((t) => (
        <PillButton key={t} label={t} variant="secondary" size="sm" disabled={disabled} onPress={() => onPick(t)} />
      ))}
    </View>
  );
}

export function feedKey(item: FeedItem) {
  return String(item.id);
}

const styles = StyleSheet.create({
  userRow: { alignItems: 'flex-end', paddingHorizontal: space.lg, marginVertical: space.sm },
  // Lovable's prompt bubble: 19px corners with a 3px tail corner.
  userBubble: {
    maxWidth: '82%',
    backgroundColor: colors.accentSoft,
    borderRadius: 19,
    borderBottomRightRadius: 3,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  userText: { fontFamily: fonts.sans, ...type.body, color: colors.ink },
  userBubbleFailed: { opacity: 0.7 },
  failedMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  failedLabel: { fontFamily: fonts.sansMedium, color: colors.ink },
  failedNote: { color: colors.ink2, textAlign: 'right', maxWidth: 420, marginTop: 2 },
  inlineAction: { paddingHorizontal: 2, paddingVertical: 2 },
  inlineActionText: { fontFamily: fonts.sansMedium, color: colors.ink, textDecorationLine: 'underline' },
  assistantRow: { paddingHorizontal: space.lg, paddingRight: space.xl, marginVertical: space.sm },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.lg, marginVertical: 4 },
  noticeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.muted },
  noticeText: { flex: 1, fontFamily: fonts.sans, color: colors.ink2 },
  card: {
    marginHorizontal: space.lg,
    marginVertical: space.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    boxShadow: shadow.surface,
    paddingHorizontal: space.md,
    paddingTop: 4,
  },
  cardItem: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  cardItemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  catDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  verb: { fontFamily: fonts.sansMedium, color: colors.ink2 },
  cardTitle: { fontFamily: fonts.sansMedium, ...type.title, color: colors.ink, marginVertical: 2 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.sm,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  statusLine: { fontFamily: fonts.sansMedium, color: colors.ink2 },
  typing: { flexDirection: 'row', gap: 6, paddingVertical: 12 },
  typingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink2 },
  welcome: { paddingHorizontal: space.lg, paddingTop: space.xxl, alignItems: 'center' },
  welcomeTitle: { fontFamily: fonts.display, ...type.headingLg, color: colors.ink, textAlign: 'center', marginBottom: space.md },
  welcomeTitleLarge: { ...type.display },
  welcomeBody: { color: colors.ink2, textAlign: 'center', maxWidth: 440 },
  quickReplies: { marginTop: space.lg, gap: 10, alignItems: 'center' },
  suggestions: { paddingHorizontal: space.md, paddingBottom: space.sm, gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
});
