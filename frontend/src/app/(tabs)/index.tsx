import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowUp } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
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
import type { DataKind, FeedItem } from '@/lib/types';
import { cn } from '@/lib/utils';
import { colors, space } from '@/theme';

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
  // Replies that saved something to the cat's memory, marked with a quiet line. This session only:
  // the feed doesn't record it, so a reload shows the memory count in the header instead.
  const [remembered, setRemembered] = useState<Set<number>>(() => new Set());
  const markRemembered = (items: FeedItem[], changed: DataKind[]) => {
    if (!changed.includes('memories')) return;
    const reply = [...items].reverse().find((i) => i.kind === 'assistant');
    if (reply) setRemembered((r) => new Set(r).add(reply.id));
  };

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
      markRemembered(res.items, res.changed);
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
      markRemembered(res.items, res.changed);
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
        return <FadeIn><AssistantMessage text={item.text} remembered={remembered.has(item.id)} /></FadeIn>;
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
  const memoryCount = memories?.length ?? 0;
  const pinned = memories?.find((m) => m.category === 'instruction');
  const subtitle = memoryCount ? `Remembers ${memoryCount} ${memoryCount === 1 ? 'thing' : 'things'}${pet?.name ? ` about ${pet.name}` : ''}` : undefined;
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
    <View className="bg-background flex-1">
      <ScreenHeader title="Mocha" subtitle={subtitle} />
      {/* Phones: the rescue's note under the header, out of the way while typing. */}
      {wide || showWelcome || welcomeAboveFailure || composing ? null : pinned ? (
        <RescuePin text={pinned.content} />
      ) : memoriesState.error && !memories ? (
        <RescuePinError onRetry={memoriesState.retry} />
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!loaded ? (
          <View className="flex-1 items-center justify-center" accessibilityLabel="Loading the conversation"><ActivityIndicator color={colors.ink2} /></View>
        ) : showLoadError ? (
          <View className="flex-1 items-center justify-center">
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
            // Inverted, so paddingBottom is the visual top: 40px clears the fade, so the oldest line at
            // rest never sits under it.
            contentContainerStyle={[{ paddingTop: space.md, paddingBottom: space.lg + space.md }, wide && { flexGrow: 1, justifyContent: 'flex-end' }]}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
          {/* Text scrolling up under the header fades into the cream rather than being cut mid-line. */}
          <View pointerEvents="none" className="absolute inset-x-0 top-0 h-10" style={topFade} />
          </View>
        )}
        <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} sending={thinking} onFocusChange={setComposing} wide={wide} />
      </KeyboardAvoidingView>
    </View>
  );
}

function dismissPending(i: FeedItem): FeedItem {
  // Replying instead of deciding drops the open suggestion (the server does the same).
  return i.kind === 'proposal' && i.data?.status === 'pending' ? { ...i, data: { ...i.data, status: 'dismissed' } } : i;
}

/**
 * The composer: a compact paper field with a hairline border and a cocoa send disc inside it on
 * the right. It starts at one line (52px), grows with the text to 144px, then scrolls inside. It
 * sits in its own row below the conversation, so it never covers a message. Focus turns the
 * border cocoa.
 */
function Composer({ value, onChange, onSend, sending, onFocusChange, wide }: {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  /** A message is on its way: the field stays editable, the button shows progress. */
  sending: boolean;
  onFocusChange?: (focused: boolean) => void;
  wide?: boolean;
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
    <View className={cn('px-4 pt-2', wide ? 'pb-6' : 'pb-3')}>
      <View
        className={cn(
          'bg-card min-h-[52px] flex-row gap-2 rounded-xl border py-1 pl-3 pr-1.5',
          multiline ? 'items-end pb-1.5' : 'items-center',
          focused ? 'border-ink-2' : 'border-border',
          Platform.select({ web: 'transition-colors duration-150' })
        )}
      >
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
          // The field's own focus is shown on the composer's border, not around the text.
          className={cn('text-foreground font-sans text-body flex-1 px-1 py-2.5', Platform.select({ web: 'outline-none' }))}
          style={[{ minHeight: INPUT_MIN, maxHeight: INPUT_MAX }, Platform.OS === 'web' && { height }]}
          maxLength={4000}
          accessibilityLabel="Message"
        />
        <Button
          size="icon"
          variant={canSend ? 'default' : 'secondary'}
          onPress={onSend}
          disabled={!canSend}
          accessibilityLabel={sending ? 'Sending' : 'Send'}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          // Drawn at 38px; the slop makes the touch target 44 x 44.
          hitSlop={3}
          className={cn('size-[38px] opacity-100', !canSend && 'bg-well')}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.ink2} />
          ) : (
            <Icon as={ArrowUp} size={18} strokeWidth={2.25} className={canSend ? 'text-primary-foreground' : 'text-faint'} />
          )}
        </Button>
      </View>
    </View>
  );
}

/** The input's height: one 24px line plus padding, growing to keep the whole field within 144px. */
const INPUT_MIN = 44;
const INPUT_MAX = 132;

/**
 * Text scrolling up under the header fades into the cream rather than being cut mid-line. 40px,
 * solid for the first third, so even a 36px line of the welcome question disappears cleanly
 * instead of showing a half-faded strip.
 */
const topFade = { backgroundImage: `linear-gradient(to bottom, ${colors.bg} 30%, rgba(250, 246, 240, 0))` };
