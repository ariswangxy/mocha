import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowUp, BellPlus, Cat, EyeOff, House, Stethoscope } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RescuePin, RescuePinError } from '@/components/RescuePin';
import { PageColumn, pageBand, pageBody, ScreenHeader } from '@/components/ScreenHeader';
import { AssistantMessage, FailedMessage, Intro, Notice, ProposalCard, Suggestions, TypingDots, UserMessage, WELCOME_BEATS, type Prompt } from '@/components/Chat';
import { FadeIn } from '@/components/Motion';
import { transitionName, withViewTransition } from '@/lib/motion';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMemoriesState, usePetState } from '@/lib/pet';
import { phoneLink } from '@/lib/phone';
import { LoadError } from '@/components/States';
import { useData } from '@/lib/store';
import { useWide } from '@/lib/useWide';
import type { DataKind, FeedItem } from '@/lib/types';
import { cn } from '@/lib/utils';
import { colors, shadow, space } from '@/theme';

/** Fresh accounts: onboarding starts as a conversation. */
const ONBOARDING_REPLIES: Prompt[] = [
  { label: 'Getting ready', text: "I'm preparing for a foster cat", icon: House },
  { label: 'Already here', text: 'My foster cat is already here', icon: Cat },
];

/**
 * The demo's seeded greeting (backend/app/demo.py, WELCOME). The intro says the same thing in
 * fewer words, so on screen it stands in for the greeting. This is display only: the greeting
 * stays in the feed, and the model never sees the feed.
 */
const DEMO_GREETING_PREFIX = 'Hi! This is a demo of Mocha';

// Short labels on the chips; each sends the full question.
const DEMO_SUGGESTIONS: Prompt[] = [
  { label: 'Still hiding', text: "She's still hiding under the bed. Is that normal?", icon: EyeOff },
  { label: 'Dewormer reminder', text: 'Remind me to give her dewormer on Saturday at 9am', icon: BellPlus },
  { label: 'Vet questions', text: 'What should I ask at her vet check-up?', icon: Stethoscope },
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
  const [look, setLook] = useState<number | null>(null); // desktop: where the suggestion under the pointer sits, for Mocha to look at
  // The first send moves the composer from the welcome to the foot of the conversation, a new
  // field; if you were typing in it, the new one takes the focus so you can carry on.
  const [refocus, setRefocus] = useState(false);
  const petState = usePetState();
  const pet = petState.data;
  const memoriesState = useMemoriesState();
  const memories = memoriesState.data;
  const tempId = useRef(-1);
  // What arrived while you watched: only these animate in, never history loading or scrolling back.
  const arrived = useRef(new Set<number>());
  const welcoming = useRef(false);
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
    arrived.current.add(optimistic.id);
    // From the welcome, one continuous move: the composer glides to the foot and Mocha shrinks
    // into her thinking spot while the welcome gives way to the conversation.
    const start = () => {
      if (welcoming.current) setRefocus(composing);
      setFeed((f) => [...f.map(dismissPending), optimistic]);
      setDraft('');
      setLook(null); // the picked suggestion leaves without a hover-out
      setFailed(null);
      setActionError(null);
      setThinking(true);
    };
    // Wait for the change to land: a send that fails at once must not be overtaken by it.
    if (welcoming.current) await withViewTransition(start);
    else start();
    try {
      const res = await api.send(message);
      // The server's copy of your message replaces the one already on screen without a second entrance.
      res.items.forEach((i) => i.kind !== 'user' && arrived.current.add(i.id));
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
      res.items.forEach((i) => i.kind !== 'user' && arrived.current.add(i.id));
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
    // Your words rise from the composer; Mocha's come into focus; her suggestion follows a beat later.
    const enter = (node: React.ReactNode, props: Omit<React.ComponentProps<typeof FadeIn>, 'children'> = {}) =>
      arrived.current.has(item.id) ? <FadeIn {...props}>{node}</FadeIn> : node;
    switch (item.kind) {
      case 'user':
        return enter(<UserMessage text={item.text} />, { y: 10, duration: 300 });
      case 'assistant':
        return enter(<AssistantMessage text={item.text} remembered={remembered.has(item.id)} />, { y: 6, duration: 440, blur: true });
      case 'notice':
        return enter(<Notice text={item.text} />);
      case 'proposal':
        return item.data
          ? enter(<ProposalCard data={item.data} busy={busyAction === item.id} onDecide={(a) => decide(item, a)} />, { delay: 160, duration: 440, y: 10 })
          : null;
      case 'typing':
        return <TypingDots />;
      case 'error':
        return <Notice text={item.text} tone="error" />;
      case 'failed':
        return failed ? (
          <FadeIn duration={260} y={4}>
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
          </FadeIn>
        ) : null;
    }
  };

  // The welcome asks after her by name: it waits for her record too, so its question is never
  // the nameless one for a frame before her name arrives.
  const showWelcome = loaded && !petState.loading && shown.length === 0 && !thinking && !failed && !loadError;
  useEffect(() => {
    welcoming.current = showWelcome;
  }, [showWelcome]);
  const showLoadError = loaded && feed.length === 0 && !failed && !!loadError;
  const wide = useWide();
  // The page title, with what Mocha remembers as its quiet caption.
  const memoryCount = memories?.length ?? 0;
  const pinned = memories?.find((m) => m.category === 'instruction');
  const subtitle = memoryCount ? `${memoryCount} ${memoryCount === 1 ? 'memory' : 'memories'}` : undefined;
  // The demo's three prompts, until the visitor has said something; a fresh account's onboarding replies.
  // Gone for good once anything has been sent, a failed send included.
  const showSuggestions = loaded && !thinking && !failed && !feed.some((i) => i.kind === 'user');
  const suggestions = (
    <Suggestions options={showSuggestions ? (demo ? DEMO_SUGGESTIONS : ONBOARDING_REPLIES) : []} onPick={send} disabled={thinking} once={!demo} onLook={setLook} />
  );
  const composer = (
    <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} sending={thinking} onFocusChange={setComposing} wide={wide} welcome={showWelcome} autoFocus={!showWelcome && refocus} />
  );

  return (
    <View className="bg-background flex-1">
      {/* Desktop: the title on the page column's row, like every page; phones keep the memory count. */}
      <ScreenHeader title="Chat" subtitle={subtitle} />
      {/* Phones: the rescue's note under the header, out of the way while typing. */}
      {wide || showWelcome || composing ? null : pinned ? (
        <View className="mt-3"><RescuePin text={pinned.content} /></View>
      ) : memoriesState.error && !memories ? (
        <View className="mt-3"><RescuePinError onRetry={memoriesState.retry} /></View>
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Wait for her record too: the cat here is drawn in her coat, so nothing else may flash in first. */}
        {!loaded || petState.loading ? (
          <View className="flex-1 items-center justify-center" accessibilityLabel="Loading the conversation"><ActivityIndicator color={colors.ink2} /></View>
        ) : showLoadError ? (
          <View className="flex-1 items-center justify-center">
            <LoadError title="Couldn't load your conversation" message={loadError!} onRetry={load} />
          </View>
        ) : showWelcome ? (
          // The empty conversation: the question, the composer right under it, then what to try,
          // centred in the workspace. The composer moves to the foot once the conversation starts.
          // Two units with one break between them: Mocha and the question (the focal point), then the
          // composer with its prompts tucked under it, on the same edges the conversation keeps.
          // The group sits at the optical centre, a little above the middle of the room under the title.
          <ScrollView
            style={wide ? pageBand.scroll : undefined}
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: space.xl, paddingBottom: space.xxl + space.xl * 2 }}
            keyboardShouldPersistTaps="handled"
          >
            <PageColumn fit="centred">
              {actionError ? <Notice text={actionError} tone="error" /> : null}
              <Intro petName={pet?.name} listening={composing || draft.trim().length > 0} look={look} />
              <FadeIn delay={WELCOME_BEATS.composer} duration={480}>
                <View className="mt-8">{composer}</View>
              </FadeIn>
              <View className="mt-3">{suggestions}</View>
            </PageColumn>
          </ScrollView>
        ) : (
          <>
          <View style={{ flex: 1 }}>
          <FlatList
            inverted
            style={wide ? pageBand.scroll : undefined}
            data={rows}
            keyExtractor={(r) => String(r.id)}
            renderItem={renderItem}
            // Once anything has been sent (even a send that failed) the welcome and its prompts are
            // gone: the conversation starts with the person's own words.
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            // One reading column, centred in the workspace. Desktop: a short conversation reads from
            // the top, under the header. Inverted, so paddingBottom is the visual top: 40px clears the fade.
            contentContainerStyle={[
              { paddingTop: space.sm, paddingBottom: space.lg + space.md },
              wide ? pageBody('centred', true) : { width: '100%' },
              wide && { flexGrow: 1, justifyContent: 'flex-end' },
            ]}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
          {/* Text scrolling up under the header fades out rather than being cut mid-line. */}
          <View pointerEvents="none" className="absolute inset-x-0 top-0 h-10" style={topFade} />
          {/* And at the foot: replies pass softly behind the composer's edge rather than ending at a line. */}
          <View pointerEvents="none" className="absolute inset-x-0 bottom-0 h-6" style={bottomFade} />
          </View>
          <View style={wide ? pageBand.fixed : undefined}>
            <PageColumn fit="centred">{composer}</PageColumn>
          </View>
          </>
        )}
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
function Composer({ value, onChange, onSend, sending, onFocusChange, wide, welcome, autoFocus }: {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  /** A message is on its way: the field stays editable, the button shows progress. */
  sending: boolean;
  onFocusChange?: (focused: boolean) => void;
  wide?: boolean;
  /** On the welcome, set in the cluster: the cluster owns the spacing around it. */
  welcome?: boolean;
  /** Take the focus when it appears (read once, on mount). */
  autoFocus?: boolean;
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
    // The field keeps the column's 24px inset on desktop, so its edges are the messages' edges.
    <View className={cn(wide ? 'px-6' : 'px-4', welcome ? null : wide ? 'pb-6 pt-3' : 'pb-3 pt-2')}>
      {/* The field itself is what glides from the welcome to the foot: the same size at both ends, so it never doubles. */}
      <View
        ref={transitionName('composer')}
        className={cn(
          'bg-card min-h-[56px] flex-row gap-2 rounded-xl border py-1.5 pl-3.5 pr-2',
          multiline ? 'items-end pb-2' : 'items-center',
          focused ? 'border-brand/40' : 'border-border',
          Platform.select({ web: 'transition-[border-color,box-shadow] duration-200 ease-out' })
        )}
        style={{ boxShadow: focused ? shadow.composerFocus : shadow.composer }}
      >
        <TextInput
          value={value}
          onChangeText={onChange}
          autoFocus={autoFocus}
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
          // Drawn at 32px; the slop makes the touch target 44 x 44.
          hitSlop={6}
          // Cocoa once there is something to send; it presses in a touch.
          className={cn(
            'size-8 rounded-lg opacity-100 md:size-8',
            canSend ? cn('bg-brand', Platform.select({ web: 'hover:bg-brand/90 active:scale-95 transition-all duration-150' })) : 'bg-well'
          )}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.ink2} />
          ) : (
            <Icon as={ArrowUp} size={16} strokeWidth={2.25} className={canSend ? 'text-primary-foreground' : 'text-faint'} />
          )}
        </Button>
      </View>
    </View>
  );
}

/** The input's height: one 24px line plus padding, growing to keep the whole field within 144px. */
const INPUT_MIN = 42;
const INPUT_MAX = 132;

/**
 * Text scrolling up under the header fades into the cream rather than being cut mid-line. 40px,
 * solid for the first third, so even a 36px line of the welcome question disappears cleanly
 * instead of showing a half-faded strip.
 */
const topFade = { backgroundImage: `linear-gradient(to bottom, ${colors.bg} 30%, rgba(255, 255, 255, 0))` };
const bottomFade = { backgroundImage: `linear-gradient(to top, ${colors.bg}, rgba(255, 255, 255, 0))` };
