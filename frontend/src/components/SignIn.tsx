import { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, TextInputProps, TextStyle, useWindowDimensions, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeIn, Notice } from '@/components/Chat';
import { PillButton, TextButton } from '@/components/Form';
import { Caption, Display, Label, Serif } from '@/components/Type';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, fonts, layout, radius, space } from '@/theme';

/** Shown instead of the app until someone signs in. */
export function SignIn() {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= layout.wideMin;
  const { signIn, startDemo } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [signup, setSignup] = useState<'open' | 'invite' | 'closed' | null>(null);
  const [demo, setDemo] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setSignup(h.signup);
        setDemo(h.demo);
      })
      .catch(() => setServerDown(true));
  }, []);

  const tryDemo = async () => {
    setBusy(true);
    setError(null);
    try {
      await startDemo();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const creating = mode === 'signup';
  const needsInvite = creating && signup === 'invite';
  // Problems are shown under each field once someone has tried to submit, and clear as they type.
  const [tried, setTried] = useState(false);
  const problems = {
    username: validateUsername(username, creating),
    password: !password ? 'Enter a password' : creating && password.length < 8 ? `${8 - password.length} more character${password.length === 7 ? '' : 's'} needed` : null,
    invite: needsInvite && !invite.trim() ? 'Enter your invite code' : null,
  };
  const valid = !problems.username && !problems.password && !problems.invite;

  const submit = async () => {
    if (busy) return;
    setTried(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(mode, username.trim(), password, invite.trim() || undefined);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const body =
    demo && !showForm ? (
      <FadeIn key="demo" delay={180}>
        <Serif style={[styles.intro, wide && styles.first]}>
          {wide
            ? 'See how it works with a sample foster kitten, already settled in.'
            : 'An AI companion for first-time foster cat caregivers. It remembers your cat, answers everyday questions, and suggests reminders and tasks. Nothing is added until you approve it.'}
        </Serif>
        {error ? <View style={styles.error}><Notice text={error} tone="error" /></View> : null}
        <View style={styles.actions}>
          <PillButton label={busy ? 'Setting up…' : 'Try the demo'} onPress={tryDemo} disabled={busy} />
          <Caption>A sample foster kitten and a real AI. No sign-up.</Caption>
          <TextButton label="Have an account? Sign in" color={colors.ink2} onPress={() => { setShowForm(true); setTried(false); }} />
        </View>
      </FadeIn>
    ) : (
      <FadeIn key="form" delay={180}>
        <Serif style={[styles.intro, wide && styles.first]}>
          {creating
            ? needsInvite
              ? 'Create an account. You need all three: a username, a password, and the invite code you were given.'
              : 'Create an account with a username and password.'
            : 'Welcome back. Sign in with your username and password.'}
        </Serif>
        <View style={styles.form}>
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
                 autoComplete="username" textContentType="username" returnKeyType="next"
                 placeholder={creating ? 'e.g. alex.fosters' : undefined}
                 hint={creating ? 'At least 3 characters, no spaces' : undefined}
                 problem={tried ? problems.username : null} />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
                 autoComplete={creating ? 'new-password' : 'current-password'}
                 textContentType={creating ? 'newPassword' : 'password'}
                 hint={creating ? 'At least 8 characters' : undefined}
                 problem={tried ? problems.password : null}
                 returnKeyType={needsInvite ? 'next' : 'go'} onSubmitEditing={submit} />
          {needsInvite ? (
            <FadeIn>
              <Field label="Invite code" value={invite} onChangeText={setInvite} autoCapitalize="none" autoCorrect={false}
                     hint="From whoever shared Mocha with you"
                     problem={tried ? problems.invite : null}
                     returnKeyType="go" onSubmitEditing={submit} />
            </FadeIn>
          ) : null}
        </View>

        {error ? <FadeIn key={error}><View style={styles.error}><Notice text={error} tone="error" /></View></FadeIn> : null}

        <View style={styles.actions}>
          <PillButton label={busy ? 'One moment…' : creating ? 'Create account' : 'Sign in'} onPress={submit} disabled={busy} />
          {signup && signup !== 'closed' ? (
            <TextButton
              label={creating ? 'I already have an account' : 'New here? Create an account'}
              color={colors.ink2}
              onPress={() => {
                setMode(creating ? 'login' : 'signup');
                setError(null);
                setTried(false);
              }}
            />
          ) : null}
          {demo ? (
            <TextButton label="Try the demo instead" color={colors.ink2} onPress={() => { setShowForm(false); setError(null); }} />
          ) : null}
        </View>
      </FadeIn>
    );

  const down = serverDown ? (
    <View style={styles.error}><Notice text="Mocha's server isn't reachable right now. Please try again in a little while." tone="error" /></View>
  ) : null;

  if (wide) {
    // Desktop: Mocha's pitch on the left, the form in a card on the right.
    return (
      <ScrollView style={styles.wideScreen} contentContainerStyle={styles.wideContent} keyboardShouldPersistTaps="handled">
        <View style={styles.wideRow}>
          <View style={styles.pitch}>
            <FadeIn><Display style={styles.bigTitle}>Mocha</Display></FadeIn>
            <FadeIn delay={90}><Serif style={styles.bigTagline}>Your first foster. You’re not alone.</Serif></FadeIn>
            <FadeIn delay={180}>
              <Serif style={styles.pitchLead}>An AI companion for first-time foster cat caregivers.</Serif>
              <View style={styles.points}>
                {POINTS.map((p) => (
                  <View key={p} style={styles.point}>
                    <View style={styles.dot} />
                    <Serif style={styles.pointText}>{p}</Serif>
                  </View>
                ))}
              </View>
            </FadeIn>
          </View>
          <FadeIn delay={120}>
            <View style={styles.card}>
              {down}
              {body}
            </View>
          </FadeIn>
        </View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
      >
        <FadeIn><Display>Mocha</Display></FadeIn>
        <FadeIn delay={90}><Serif style={styles.tagline}>Your first foster. You’re not alone.</Serif></FadeIn>
        {down}
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const POINTS = [
  'Remembers your cat: the rescue’s instructions, habits, what helps.',
  'Answers the everyday questions of a first foster, calmly.',
  'Suggests reminders and tasks. Nothing is added until you approve it.',
];

function validateUsername(raw: string, creating: boolean): string | null {
  const name = raw.trim().toLowerCase();
  if (!name) return 'Enter a username';
  if (!creating) return null;
  if (name.length < 3) return 'At least 3 characters';
  if (name.length > 32) return 'At most 32 characters';
  if (!/^[a-z0-9]/.test(name)) return 'Start with a letter or number';
  if (!/^[a-z0-9_.-]+$/.test(name)) return 'Only letters, numbers, dots, dashes or underscores (no spaces)';
  return null;
}

/** A labelled input with an underline that warms to the accent on focus, and a hint or problem below. */
function Field({ label, hint, problem, onFocus, onBlur, secureTextEntry, ...props }: TextInputProps & { label: string; hint?: string; problem?: string | null }) {
  const [focus] = useState(() => new Animated.Value(0));
  const [hidden, setHidden] = useState(true);
  const to = (v: number) => Animated.timing(focus, { toValue: v, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
  const note = problem ?? hint;
  return (
    <View style={styles.field}>
      <Label style={problem ? { color: colors.danger } : undefined}>{label}</Label>
      <View>
        <TextInput
          placeholderTextColor={colors.muted}
          {...props}
          onFocus={(e) => { to(1); onFocus?.(e); }}
          onBlur={(e) => { to(0); onBlur?.(e); }}
          secureTextEntry={secureTextEntry && hidden}
          style={[styles.input, secureTextEntry && styles.inputWithEye, problem ? { borderBottomColor: colors.danger } : null]}
        />
        <Animated.View pointerEvents="none" style={[styles.focusLine, { transform: [{ scaleX: focus }] }]} />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={({ pressed }) => [styles.eye, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Feather name={hidden ? 'eye' : 'eye-off'} size={18} color={colors.ink2} />
          </Pressable>
        ) : null}
      </View>
      {note ? (
        <FadeIn key={note}>
          <Caption style={[styles.note, problem ? { color: colors.danger } : null]}>{note}</Caption>
        </FadeIn>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, maxWidth: 480, width: '100%', alignSelf: 'center' },
  tagline: { color: colors.ink2, marginTop: space.sm },
  intro: { marginTop: space.xl },
  form: { marginTop: space.xl, gap: space.lg },
  field: { gap: 2 },
  input: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.ink,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
    // The underline is the focus cue on web; hide the browser's own ring (outlineStyle 'none' is web-only, so not in RN's types).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
  },
  inputWithEye: { paddingRight: 40 },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 36, alignItems: 'flex-end', justifyContent: 'center' },
  first: { marginTop: 0 },
  wideScreen: { flex: 1, backgroundColor: colors.backdrop },
  wideContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.xxl, paddingHorizontal: space.xl },
  wideRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 72, width: '100%', maxWidth: 1040, alignSelf: 'center' },
  pitch: { flex: 1, maxWidth: 460 },
  bigTitle: { fontSize: 64, lineHeight: 72, letterSpacing: -1 },
  bigTagline: { fontSize: 22, lineHeight: 30, color: colors.ink2, marginTop: space.sm },
  pitchLead: { marginTop: space.xl, fontSize: 18, lineHeight: 27 },
  points: { marginTop: space.lg, gap: space.md },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 9 },
  pointText: { flex: 1, color: colors.ink2 },
  card: {
    width: 420,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: space.xl,
    boxShadow: '0 18px 48px rgba(31, 36, 48, 0.08)',
  },
  focusLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: colors.accent },
  note: { marginTop: 6 },
  error: { marginTop: space.md, marginHorizontal: -space.lg },
  actions: { marginTop: space.xl, alignItems: 'flex-start', gap: space.lg },
});
