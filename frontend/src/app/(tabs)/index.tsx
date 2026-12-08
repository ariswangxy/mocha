import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { RescuePin, RescuePinError, ScreenHeader } from '@/components/ScreenHeader';
import { AssistantMessage, FadeIn, FailedMessage, Notice, ProposalCard, Suggestions, TypingDots, UserMessage, Welcome } from '@/components/Chat';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { petSubtitle, useMemoriesState, usePet } from '@/lib/pet';
import { phoneLink } from '@/lib/phone';
import { LoadError } from '@/components/States';
import { useData } from '@/lib/store';
import { useWide } from '@/lib/useWide';
import type { FeedItem } from '@/lib/types';
import { Caption } from '@/components/Type';
import { focusRing } from '@/components/Form';
import { colors, fonts, radius, shadow, space, type } from '@/theme';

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

  // Inverted list: newest first.
  const rows: Row[] = useMemo(() => {
    const r: Row[] = [...feed].reverse();
    if (thinking) r.unshift({ id: -100000, kind: 'typing' });
    if (failed) r.unshift({ id: -100002, kind: 'failed' });
    const notice = actionError ?? (feed.length ? loadError : null);
    if (notice) r.unshift({ id: -100001, kind: 'error', text: notice });
    return r;
  }, [feed, thinking, failed, actionError, loadError]);

  const renderItem = ({ item, index }: { item: Row; index: number }) => {
    switch (item.kind) {
      case 'user':
        return <FadeIn><UserMessage text={item.text} /></FadeIn>;
      case 'assistant': {
        // Mocha's name heads a turn: shown unless the message just before was also Mocha's.
        const before = rows[index + 1];
        return <FadeIn><AssistantMessage text={item.text} showName={before?.kind !== 'assistant'} /></FadeIn>;
      }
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

  const showWelcome = loaded && feed.length === 0 && !thinking && !failed && !loadError;
  const showLoadError = loaded && feed.length === 0 && !failed && !!loadError;
  // The very first message failed: keep Mocha's welcome above it, so the page still explains
  // itself and the other quick reply stays one tap away.
  const welcomeAboveFailure = loaded && feed.length === 0 && !!failed && !loadError;
  const wide = useWide();
  // Desktop: the rail already carries the cat's name plate, so the header introduces Mocha and
  // what it remembers. Phones: the header is the name plate.
  const remembered = memories?.length ?? 0;
  const pinned = memories?.find((m) => m.category === 'instruction');
  const header = wide
    ? { title: 'Mocha', subtitle: pet?.name && remembered ? `Remembers ${remembered} ${remembered === 1 ? 'thing' : 'things'} about ${pet.name}` : 'Your foster companion' }
    : { title: pet ? pet.name || 'Mocha' : ' ', subtitle: pet ? petSubtitle(pet) : ' ' };
  const showSuggestions = auth.status === 'signedIn' && auth.demo && loaded && !thinking && !feed.some((i) => i.kind === 'user');

  return (
    <View style={styles.screen}>
      {/* The empty chat is Mocha's first note: on desktop it needs no header above it. */}
      {showWelcome || welcomeAboveFailure ? (wide ? null : <ScreenHeader title="Mocha" />) : <ScreenHeader title={header.title} subtitle={header.subtitle} voice={!wide && !!pet?.name} />}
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
            <Welcome onPick={send} disabled={thinking} large={wide} />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
          <FlatList
            inverted
            data={rows}
            keyExtractor={(r) => String(r.id)}
            renderItem={renderItem}
            // The list is inverted, so its footer sits at the top.
            ListFooterComponent={welcomeAboveFailure ? <Welcome onPick={send} disabled={thinking} large={wide} /> : undefined}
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
        {showSuggestions ? <Suggestions items={DEMO_SUGGESTIONS} onPick={send} disabled={thinking} /> : null}
        <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} disabled={thinking} catName={pet?.name} keyboardHint={wide} onFocusChange={setComposing} />
      </KeyboardAvoidingView>
    </View>
  );
}

function dismissPending(i: FeedItem): FeedItem {
  // Replying instead of deciding drops the open suggestion (the server does the same).
  return i.kind === 'proposal' && i.data?.status === 'pending' ? { ...i, data: { ...i.data, status: 'dismissed' } } : i;
}

/**
 * The composer: a strip of white paper with a cocoa ring that firms up on focus. The input
 * starts one line tall and grows with the text. Desktop keeps a toolbar row for the keyboard
 * hint; on phones the send disc sits inline, so the conversation keeps its room.
 */
function Composer({ value, onChange, onSend, disabled, catName, keyboardHint, onFocusChange }: {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  disabled: boolean;
  catName?: string;
  keyboardHint?: boolean;
  onFocusChange?: (focused: boolean) => void;
}) {
  const canSend = value.trim().length > 0 && !disabled;
  const [focused, setFocused] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const inline = !keyboardHint;
  const sendButton = (
    <Pressable
      onPress={onSend}
      disabled={!canSend}
      accessibilityRole="button"
      accessibilityLabel="Send"
      // At least 44pt to touch, whatever the disc's drawn size.
      hitSlop={inline ? 2 : 5}
      style={({ pressed, focused: f }: { pressed: boolean; focused?: boolean }) => [
        styles.send,
        inline && styles.sendInline,
        canSend ? styles.sendOn : styles.sendOff,
        pressed && { transform: [{ scale: 0.94 }] },
        focusRing(f),
      ]}
    >
      <Feather name="arrow-up" size={18} color={canSend ? colors.onAccent : colors.muted} />
    </Pressable>
  );
  return (
    <View style={[styles.composerWrap, inline && styles.composerWrapInline]}>
      <View style={[styles.composer, inline && styles.composerInline, focused && styles.composerFocused]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          onFocus={() => { setFocused(true); onFocusChange?.(true); }}
          onBlur={() => { setFocused(false); onFocusChange?.(false); }}
          // Phones get the short form, so the field starts one line tall.
          placeholder={inline ? (catName ? `Tell Mocha about ${catName}…` : 'Ask Mocha anything…') : catName ? `Tell Mocha about ${catName}, or ask anything…` : 'Ask Mocha anything…'}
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
          style={[styles.input, inline && styles.inputInline, Platform.OS === 'web' && { height: Math.min(160, Math.max(inline ? 40 : 32, contentHeight)) }]}
          maxLength={4000}
          accessibilityLabel="Message"
        />
        {inline ? (
          sendButton
        ) : (
          <View style={styles.toolbar}>
            <Caption style={styles.hint}>Enter to send · Shift+Enter for a new line</Caption>
            {sendButton}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 20, backgroundImage: `linear-gradient(to bottom, ${colors.bg}, rgba(250, 246, 240, 0))` },
  composerWrap: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.md },
  composer: {
    backgroundColor: colors.surface,
    borderRadius: radius.composer,
    boxShadow: shadow.composer,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 4,
  },
  composerFocused: { boxShadow: shadow.composerFocus },
  input: {
    fontFamily: fonts.sans,
    ...type.body,
    color: colors.ink,
    minHeight: 40,
    maxHeight: 160,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 6 },
  hint: { color: colors.ink2 },
  send: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  sendInline: { width: 40, height: 40, borderRadius: 20 },
  composerWrapInline: { paddingHorizontal: space.lg - 8, paddingBottom: space.sm + 4 },
  composerInline: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingLeft: 12, paddingRight: 6, paddingTop: 6, paddingBottom: 6 },
  inputInline: { flex: 1, minHeight: 40, paddingTop: 8, paddingBottom: 8 },
  sendOn: { backgroundColor: colors.accent, boxShadow: shadow.button },
  sendOff: { backgroundColor: colors.accentSoft },
});
