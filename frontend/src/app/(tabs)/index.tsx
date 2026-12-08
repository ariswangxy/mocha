import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { differenceInCalendarDays } from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AssistantMessage, FadeIn, Notice, ProposalCard, Suggestions, TypingDots, UserMessage, Welcome } from '@/components/Chat';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fromYmd } from '@/lib/dates';
import { useData } from '@/lib/store';
import { STAGES, type FeedItem, type Pet } from '@/lib/types';
import { colors, fonts, radius, space } from '@/theme';

const DEMO_SUGGESTIONS = [
  "She's still hiding under the bed. Is that normal?",
  'Remind me to give her dewormer on Saturday at 9am',
  'What should I ask at her vet check-up?',
];

type Row = FeedItem | { id: number; kind: 'typing' } | { id: number; kind: 'error'; text: string };

export default function AgentScreen() {
  const { versions, bump } = useData();
  const { state: auth } = useAuth();
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hasOlder, setHasOlder] = useState(true);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [busyAction, setBusyAction] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pet, setPet] = useState<Pet | null>(null);
  const tempId = useRef(-1);

  const load = useCallback(async () => {
    try {
      const items = await api.feed();
      setFeed(items);
      setHasOlder(items.length >= 60);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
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
    setError(null);
    setThinking(true);
    try {
      const res = await api.send(message);
      merge(res.items);
      bump(res.changed);
    } catch (e) {
      setFeed((f) => f.filter((i) => i.id !== optimistic.id));
      setDraft(message);
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
      load();
    } finally {
      setThinking(false);
    }
  };

  const decide = async (item: FeedItem, approve: boolean) => {
    if (!item.data) return;
    setBusyAction(item.id);
    setError(null);
    if (approve) setThinking(true);
    try {
      const res = await api.decide(item.data.action_id, approve);
      Haptics.notificationAsync(approve ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      merge(res.items);
      bump(res.changed);
    } catch (e) {
      setError((e as Error).message);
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
    if (error) r.unshift({ id: -100001, kind: 'error', text: error });
    return r;
  }, [feed, thinking, error]);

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
    }
  };

  const showWelcome = loaded && feed.length === 0 && !thinking;
  const showSuggestions = auth.status === 'signedIn' && auth.demo && loaded && !thinking && !feed.some((i) => i.kind === 'user');

  return (
    <View style={styles.screen}>
      <ScreenHeader title={pet?.name || 'Mocha'} subtitle={subtitleFor(pet)} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!loaded ? (
          <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
        ) : showWelcome ? (
          <View style={{ flex: 1 }}>
            {error ? <Notice text={error} tone="error" /> : null}
            <Welcome onPick={send} disabled={thinking} />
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
        <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} disabled={thinking} catName={pet?.name} />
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

function Composer({ value, onChange, onSend, disabled, catName }: {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  disabled: boolean;
  catName?: string;
}) {
  const canSend = value.trim().length > 0 && !disabled;
  return (
    <View style={styles.composerWrap}>
      <View style={styles.composer}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={catName ? `Ask anything about ${catName}…` : 'Ask anything…'}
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
        <Pressable
          onPress={onSend}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={[styles.send, { backgroundColor: canSend ? colors.accent : colors.hairline }]}
        >
          <Feather name="arrow-up" size={18} color={canSend ? colors.onAccent : colors.muted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  composerWrap: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm, backgroundColor: colors.bg },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 21,
    color: colors.ink,
    maxHeight: 140,
    paddingTop: 8,
    paddingBottom: 8,
  },
  send: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginLeft: 8, marginBottom: 2 },
});
