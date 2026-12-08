import { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TextInputProps, TextStyle, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeIn, Notice } from '@/components/Chat';
import { PillButton, TextButton } from '@/components/Form';
import { Caption, Display, Label, Serif } from '@/components/Type';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, fonts, space } from '@/theme';

/** Shown instead of the app until someone signs in. */
export function SignIn() {
  const insets = useSafeAreaInsets();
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

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
      >
        <FadeIn><Display>Mocha</Display></FadeIn>
        <FadeIn delay={90}><Serif style={styles.tagline}>Your first foster. You’re not alone.</Serif></FadeIn>

        {serverDown ? (
          <View style={styles.error}><Notice text="Mocha's server isn't reachable right now. Please try again in a little while." tone="error" /></View>
        ) : null}

        {demo && !showForm ? (
          <FadeIn key="demo" delay={180}>
            <Serif style={styles.intro}>
              An AI companion for first-time foster cat caregivers. It remembers your cat, answers everyday questions, and
              suggests reminders and tasks. Nothing is added until you approve it.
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
        <Serif style={styles.intro}>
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
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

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
function Field({ label, hint, problem, onFocus, onBlur, ...props }: TextInputProps & { label: string; hint?: string; problem?: string | null }) {
  const [focus] = useState(() => new Animated.Value(0));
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
          style={[styles.input, problem ? { borderBottomColor: colors.danger } : null]}
        />
        <Animated.View pointerEvents="none" style={[styles.focusLine, { transform: [{ scaleX: focus }] }]} />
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
  focusLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: colors.accent },
  note: { marginTop: 6 },
  error: { marginTop: space.md, marginHorizontal: -space.lg },
  actions: { marginTop: space.xl, alignItems: 'flex-start', gap: space.lg },
});
