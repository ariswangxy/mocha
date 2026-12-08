import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { differenceInCalendarDays } from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AssistantMessage, FadeIn, FailedMessage, Notice, ProposalCard, Suggestions, TypingDots, UserMessage, Welcome } from '@/components/Chat';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fromYmd } from '@/lib/dates';
import { phoneLink } from '@/lib/phone';
import { LoadError } from '@/components/States';
import { useData } from '@/lib/store';
import { useWide } from '@/lib/useWide';
import { STAGES, type FeedItem, type Pet } from '@/lib/types';
import { Caption } from '@/components/Type';
import { colors, fonts, glow, glowBackground, gradient, layout, motion, radius, shadow, space, type } from '@/theme';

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
  const [pet, setPet] = useState<Pet | null>(null);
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

  useEffect(() => {
    api.getPet().then(setPet).catch(() => {});
  }, [versions.pet]);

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

  const showWelcome = loaded && feed.length === 0 && !thinking && !failed && !loadError;
  const showLoadError = loaded && feed.length === 0 && !failed && !!loadError;
  const wide = useWide();
  const { width } = useWindowDimensions();
  // On desktop the screen sits in a centred column; the glow reaches past it to the window's edge.
  const bleed = wide ? Math.max(0, (width - layout.sidebar - layout.chat) / 2) : 0;
  const showSuggestions = auth.status === 'signedIn' && auth.demo && loaded && !thinking && !feed.some((i) => i.kind === 'user');

  return (
    <View style={styles.screen}>
      {/* The empty chat sits on the signature glow, like a landing page's prompt. */}
      {showWelcome ? <View pointerEvents="none" style={[styles.glow, { left: -bleed, right: -bleed }]} /> : null}
      <ScreenHeader title={pet?.name || 'Mocha'} subtitle={showWelcome ? undefined : subtitleFor(pet)} />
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
          <FlatList
            inverted
            data={rows}
            keyExtractor={(r) => String(r.id)}
            renderItem={renderItem}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            contentContainerStyle={{ paddingVertical: space.md }}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
        )}
        {showSuggestions ? <Suggestions items={DEMO_SUGGESTIONS} onPick={send} disabled={thinking} /> : null}
        <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} disabled={thinking} catName={pet?.name} onGlow={showWelcome} keyboardHint={wide} />
      </KeyboardAvoidingView>
    </View>
  );
}

function dismissPending(i: FeedItem): FeedItem {
  // Replying instead of deciding drops the open suggestion (the server does the same).
  return i.kind === 'proposal' && i.data?.status === 'pending' ? { ...i, data: { ...i.data, status: 'dismissed' } } : i;
}

function subtitleFor(pet: Pet | null): string {
  if (!pet || (!pet.name && pet.foster_stage === 'unknown')) return 'Your first foster. You’re not alone.';
  const stage = STAGES.find((s) => s.value === pet.foster_stage)?.label;
  let day = '';
  if (pet.arrival_date) {
    const n = differenceInCalendarDays(new Date(), fromYmd(pet.arrival_date));
    if (n >= 0) day = `Day ${n + 1} together`;
    else if (n === -1) day = 'Arrives tomorrow';
    else day = `Arrives in ${-n} days`;
  }
  return [stage, day].filter(Boolean).join(' · ') || 'Your foster companion';
}

function Composer({ value, onChange, onSend, disabled, catName, onGlow, keyboardHint }: {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  disabled: boolean;
  catName?: string;
  onGlow?: boolean;
  keyboardHint?: boolean;
}) {
  const canSend = value.trim().length > 0 && !disabled;
  const [focus] = useState(() => new Animated.Value(0));
  const fade = (to: number) =>
    Animated.timing(focus, { toValue: to, duration: motion.base, easing: Easing.bezier(...motion.decelerate), useNativeDriver: Platform.OS !== 'web' }).start();
  return (
    <View style={[styles.composerWrap, onGlow && styles.composerWrapOnGlow]}>
      {/* Lovable's focus underglow: the gradient line, blurred, fading in under the box. */}
      {/* iOS can't blur a view, and an unblurred line looks wrong, so the underglow is web/Android only. */}
      {Platform.OS !== 'ios' ? <Animated.View pointerEvents="none" style={[styles.underglow, { opacity: focus }]} /> : null}
      <View style={[styles.composer, onGlow && styles.composerOnGlow]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          onFocus={() => fade(1)}
          onBlur={() => fade(0)}
          placeholder={catName ? `Ask Mocha anything about ${catName}…` : 'Ask Mocha anything…'}
          placeholderTextColor={colors.muted}
          multiline
          // On the web, Enter sends and Shift+Enter starts a new line, as in most chat apps.
          onKeyPress={Platform.OS === 'web' ? (e) => {
            const k = e.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
            if (k.key === 'Enter' && !k.shiftKey && !k.isComposing) {
              e.preventDefault();
              if (canSend) onSend();
            }
          } : undefined}
          style={styles.input}
          maxLength={4000}
          accessibilityLabel="Message"
        />
        <View style={styles.toolbar}>
          <Caption style={styles.hint}>{keyboardHint ? 'Enter to send · Shift+Enter for a new line' : ''}</Caption>
          <Pressable
            onPress={onSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send"
            style={({ pressed }) => [styles.send, canSend ? styles.sendOn : styles.sendOff, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            <Feather name="arrow-up" size={18} color={canSend ? colors.onAccent : colors.muted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', left: 0, right: 0, top: '30%', bottom: 0, backgroundImage: glowBackground },
  composerWrap: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.md },
  composerWrapOnGlow: { paddingBottom: space.xl },
  underglow: {
    position: 'absolute',
    left: space.md + 24,
    right: space.md + 24,
    bottom: space.md - 4,
    height: 8,
    borderRadius: radius.pill,
    backgroundImage: glow.line,
    filter: 'blur(6px)',
  },
  composer: {
    backgroundColor: colors.surface,
    borderRadius: radius.composer,
    borderWidth: 0.5,
    borderColor: colors.surface,
    boxShadow: shadow.composerQuiet,
    padding: 12,
    gap: 4,
  },
  composerOnGlow: { boxShadow: shadow.composer },
  input: {
    fontFamily: fonts.sans,
    ...type.body,
    color: colors.ink,
    minHeight: 40,
    maxHeight: 160,
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 6,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8 },
  hint: { color: colors.muted },
  send: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sendOn: { backgroundColor: colors.accent, backgroundImage: gradient.buttonInverse, boxShadow: shadow.buttonInverse },
  sendOff: { backgroundColor: 'rgba(0, 0, 0, 0.06)' },
});
