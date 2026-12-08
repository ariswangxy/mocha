import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { RescuePin, RescuePinError } from '@/components/RescuePin';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AssistantMessage, FadeIn, FailedMessage, Intro, Notice, ProposalCard, TypingDots, UserMessage } from '@/components/Chat';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMemoriesState, usePet } from '@/lib/pet';
import { phoneLink } from '@/lib/phone';
import { LoadError } from '@/components/States';
import { useData } from '@/lib/store';
import { useWide } from '@/lib/useWide';
import type { FeedItem } from '@/lib/types';
import { focusRing } from '@/components/Form';
import { colors, fonts, radius, shadow, space, type } from '@/theme';

/** Fresh accounts: onboarding starts as a conversation. */
const ONBOARDING_REPLIES = ["I'm preparing for a foster cat", 'My foster cat is already here'];

/**
 * The demo's seeded greeting (backend/app/demo.py, WELCOME). The intro says the same thing in
 * fewer words, so on screen it stands in for the greeting. This is display only: the greeting
 * stays in the feed, and the model never sees the feed.
 */
const DEMO_GREETING_PREFIX = 'Hi! This is a demo of Mocha';

const DEMO_SUGGESTIONS = [
  "She's still hiding under the bed. Is that normal?",
  'Remind me to give her dewormer on Saturday at 9am',
  'What should I ask at her vet check-up?',
];

type Failed = { text: string; reason: string };
type Row = FeedItem | { id: number; kind: 'typing' } | { id: number; kind: 'error'; text: string } | { id: number; kind: 'failed' };

export default function AgentScreen() {
  const { versions, bump } = useData();
  const { state: auth } = useAuth();
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hasOlder, setHasOlder] = useState(true);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [busyAction, setBusyAction] = useState<number | null>(null);
  // Kept apart on purpose: reloading the feed after a failed send must not erase the failure.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [composing, setComposing] = useState(false); // phones: the keyboard is up
  const pet = usePet();
  const memoriesState = useMemoriesState();
  const memories = memoriesState.data;
  const tempId = useRef(-1);

  const load = useCallback(async () => {
    try {
      const items = await api.feed();
      setFeed(items);
      setHasOlder(items.length >= 60);
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // "Start a fresh conversation" in Profile clears the feed.
  useEffect(() => {
    if (versions.chat) load();
  }, [versions.chat, load]);

  const loadOlder = async () => {
    if (!hasOlder || !feed.length) return;
    const older = await api.feed(feed[0].id).catch(() => []);
    setHasOlder(older.length >= 60);
    if (older.length) setFeed((f) => [...older, ...f]);
  };

  const merge = (incoming: FeedItem[]) =>
    setFeed((f) => {
      const byId = new Map(incoming.map((i) => [i.id, i]));
      const kept = f.filter((i) => i.id > 0).map((i) => byId.get(i.id) ?? i);
      const known = new Set(kept.map((i) => i.id));
      return [...kept, ...incoming.filter((i) => !known.has(i.id))];
    });

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || thinking) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const optimistic: FeedItem = { id: tempId.current--, kind: 'user', text: message, data: null, created_at: new Date().toISOString() };
    setFeed((f) => [...f.map(dismissPending), optimistic]);
    setDraft('');
    setFailed(null);
    setActionError(null);
    setThinking(true);
    try {
      const res = await api.send(message);
      merge(res.items);
      bump(res.changed);
    } catch (e) {
      // The server keeps nothing from a failed turn, so the message stays here, marked, with Retry.
      setFeed((f) => f.filter((i) => i.id !== optimistic.id));
      setFailed({ text: message, reason: e instanceof ApiError ? e.message : 'Something went wrong. Try again.' });
      load(); // brings back a suggestion the reply would have skipped
    } finally {
      setThinking(false);
    }
  };

  const decide = async (item: FeedItem, approve: boolean) => {
    if (!item.data) return;
    setBusyAction(item.id);
    setActionError(null);
    if (approve) setThinking(true);
    try {
      const res = await api.decide(item.data.action_id, approve);
      Haptics.notificationAsync(approve ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      merge(res.items);
      bump(res.changed);
    } catch (e) {
      setActionError((e as Error).message);
      load();
    } finally {
      setBusyAction(null);
      setThinking(false);
    }
  };

  const demo = auth.status === 'signedIn' && auth.demo;
  const shown = useMemo(
    () => (demo ? feed.filter((i) => !(i.kind === 'assistant' && i.text.startsWith(DEMO_GREETING_PREFIX))) : feed),
    [feed, demo],
  );

  // Inverted list: newest first.
  const rows: Row[] = useMemo(() => {
    const r: Row[] = [...shown].reverse();
    if (thinking) r.unshift({ id: -100000, kind: 'typing' });
    if (failed) r.unshift({ id: -100002, kind: 'failed' });
    const notice = actionError ?? (feed.length ? loadError : null);
    if (notice) r.unshift({ id: -100001, kind: 'error', text: notice });
    return r;
  }, [shown, feed.length, thinking, failed, actionError, loadError]);

  const renderItem = ({ item }: { item: Row }) => {
    switch (item.kind) {
      case 'user':
        return <FadeIn><UserMessage text={item.text} /></FadeIn>;
      case 'assistant':
        return <FadeIn><AssistantMessage text={item.text} /></FadeIn>;
      case 'notice':
        return <FadeIn><Notice text={item.text} /></FadeIn>;
      case 'proposal':
        return item.data ? (
          <FadeIn><ProposalCard data={item.data} busy={busyAction === item.id} onDecide={(a) => decide(item, a)} /></FadeIn>
        ) : null;
      case 'typing':
        return <TypingDots />;
      case 'error':
        return <Notice text={item.text} tone="error" />;
      case 'failed':
        return failed ? (
          <FailedMessage
            text={failed.text}
            reason={failed.reason}
            catName={pet?.name}
            rescueCall={phoneLink(pet?.org_contact)}
            onRetry={() => send(failed.text)}
            onEdit={() => {
              setDraft(failed.text);
              setFailed(null);
            }}
          />
        ) : null;
    }
  };

  const showWelcome = loaded && shown.length === 0 && !thinking && !failed && !loadError;
  const showLoadError = loaded && feed.length === 0 && !failed && !!loadError;
  // The very first message failed: keep the intro above it, so the page still explains itself
  // and the other quick reply stays one tap away.
  const welcomeAboveFailure = loaded && shown.length === 0 && !!failed && !loadError;
  const wide = useWide();
  // A compact "Mocha" heading, with what it remembers as quiet secondary text.
  const remembered = memories?.length ?? 0;
  const pinned = memories?.find((m) => m.category === 'instruction');
  const subtitle = remembered ? `Remembers ${remembered} ${remembered === 1 ? 'thing' : 'things'}${pet?.name ? ` about ${pet.name}` : ''}` : undefined;
  // The demo's three prompts, until the visitor has said something.
  const showSuggestions = demo && loaded && !thinking && !feed.some((i) => i.kind === 'user');
  const intro = (
    <Intro
      petName={pet?.name}
      demo={demo}
      options={demo ? (showSuggestions ? DEMO_SUGGESTIONS : []) : ONBOARDING_REPLIES}
      onPick={send}
      disabled={thinking}
      once={!demo}
      large={wide}
    />
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Mocha" subtitle={subtitle} />
      {/* Phones: the rescue's note under the header, out of the way while typing. */}
      {wide || showWelcome || welcomeAboveFailure || composing ? null : pinned ? (
        <RescuePin text={pinned.content} />
      ) : memoriesState.error && !memories ? (
        <RescuePinError onRetry={memoriesState.retry} />
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!loaded ? (
          <View style={styles.center}><ActivityIndicator color={colors.ink2} /></View>
        ) : showLoadError ? (
          <View style={styles.center}>
            <LoadError title="Couldn't load your conversation" message={loadError!} onRetry={load} />
          </View>
        ) : showWelcome ? (
          <View style={{ flex: 1 }}>
            {actionError ? <Notice text={actionError} tone="error" /> : null}
            {intro}
          </View>
        ) : (
          <View style={{ flex: 1 }}>
          <FlatList
            inverted
            data={rows}
            keyExtractor={(r) => String(r.id)}
            renderItem={renderItem}
            // The list is inverted, so its footer sits at the top: in the demo the intro stays at the
            // head of the conversation; elsewhere it stays only above a failed first message.
            ListFooterComponent={(demo && !hasOlder) || welcomeAboveFailure ? intro : undefined}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            // Desktop: a short conversation reads from the top, under the header, not from the floor.
            contentContainerStyle={[{ paddingVertical: space.md }, wide && { flexGrow: 1, justifyContent: 'flex-end' }]}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
          {/* Text scrolling up under the header fades into the cream rather than being cut mid-line. */}
          <View pointerEvents="none" style={styles.topFade} />
          </View>
        )}
        <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} sending={thinking} onFocusChange={setComposing} />
      </KeyboardAvoidingView>
    </View>
  );
}

function dismissPending(i: FeedItem): FeedItem {
  // Replying instead of deciding drops the open suggestion (the server does the same).
  return i.kind === 'proposal' && i.data?.status === 'pending' ? { ...i, data: { ...i.data, status: 'dismissed' } } : i;
}

/**
 * The composer: a 56px white field with a 1px border and the send button inline on the right.
 * It grows with the text up to 144px, then scrolls inside. It sits in its own row below the
 * conversation, so it never covers a message.
 */
function Composer({ value, onChange, onSend, sending, onFocusChange }: {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  /** A message is on its way: the field stays editable, the button shows progress. */
  sending: boolean;
  onFocusChange?: (focused: boolean) => void;
}) {
  const canSend = value.trim().length > 0 && !sending;
  const [focused, setFocused] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  // The web reports a field's scroll height, which never drops below the height it was given.
  // So when the text gets shorter (a deleted line, or the draft cleared on send), measure
  // again from one line.
  const lastLength = useRef(value.length);
  useEffect(() => {
    if (value.length < lastLength.current) setContentHeight(0);
    lastLength.current = value.length;
  }, [value]);
  const height = Math.min(INPUT_MAX, Math.max(INPUT_MIN, contentHeight));
  // One line: the text and the button share a centre. More lines: the button stays at the foot.
  const multiline = contentHeight > INPUT_MIN + 2;
  return (
    <View style={styles.composerWrap}>
      <View style={[styles.composer, multiline && styles.composerMultiline, focused && styles.composerFocused]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          onFocus={() => { setFocused(true); onFocusChange?.(true); }}
          onBlur={() => { setFocused(false); onFocusChange?.(false); }}
          placeholder="Ask Mocha anything…"
          placeholderTextColor={colors.muted}
          multiline
          {...(Platform.OS === 'web' ? { rows: 1 } : null)}
          onContentSizeChange={(e) => setContentHeight(e.nativeEvent.contentSize.height)}
          // On the web, Enter sends and Shift+Enter starts a new line, as in most chat apps.
          onKeyPress={Platform.OS === 'web' ? (e) => {
            const k = e.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
            if (k.key === 'Enter' && !k.shiftKey && !k.isComposing) {
              e.preventDefault();
              if (canSend) onSend();
            }
          } : undefined}
          style={[styles.input, Platform.OS === 'web' && { height }]}
          maxLength={4000}
          accessibilityLabel="Message"
        />
        <Pressable
          onPress={onSend}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={sending ? 'Sending' : 'Send'}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          // The disc is drawn at 36px; the slop makes the touch target 44 x 44.
          hitSlop={4}
          style={({ pressed, focused: f }: { pressed: boolean; focused?: boolean }) => [
            styles.send,
            canSend ? styles.sendOn : styles.sendOff,
            pressed && { transform: [{ scale: 0.94 }] },
            focusRing(f),
          ]}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.ink2} />
          ) : (
            <Feather name="arrow-up" size={18} color={canSend ? colors.onAccent : colors.faint} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

/** The input's height: one 24px line plus padding, growing to keep the whole field within 144px. */
const INPUT_MIN = 44;
const INPUT_MAX = 128;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 20, backgroundImage: `linear-gradient(to bottom, ${colors.bg}, rgba(250, 246, 240, 0))` },
  composerWrap: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.md },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 12,
    paddingRight: 9,
    paddingVertical: 5,
  },
  composerMultiline: { alignItems: 'flex-end', paddingBottom: 9 },
  composerFocused: { borderColor: colors.ink2 },
  input: {
    flex: 1,
    fontFamily: fonts.sans,
    ...type.body,
    color: colors.ink,
    minHeight: INPUT_MIN,
    maxHeight: INPUT_MAX,
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sendOn: { backgroundColor: colors.ink2 },
  sendOff: { backgroundColor: colors.well },
});
