import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Notice } from '@/components/Chat';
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
  const canSubmit = username.trim().length >= 3 && password.length >= (creating ? 8 : 1) && !busy;

  const submit = async () => {
    if (!canSubmit) return;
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
        <Display>Mocha</Display>
        <Serif style={styles.tagline}>Your first foster. You're not alone.</Serif>

        {serverDown ? (
          <View style={styles.error}><Notice text="Mocha's server isn't reachable right now. Please try again in a little while." tone="error" /></View>
        ) : null}

        {demo && !showForm ? (
          <>
            <Serif style={styles.intro}>
              An AI companion for first-time foster cat caregivers. It remembers your cat, answers everyday questions, and
              suggests reminders and tasks. Nothing is added until you approve it.
            </Serif>
            {error ? <View style={styles.error}><Notice text={error} tone="error" /></View> : null}
            <View style={styles.actions}>
              <PillButton label={busy ? 'Setting up…' : 'Try the demo'} onPress={tryDemo} disabled={busy} />
              <Caption>A sample foster kitten and a real AI. No sign-up.</Caption>
              <TextButton label="Have an account? Sign in" color={colors.ink2} onPress={() => setShowForm(true)} />
            </View>
          </>
        ) : (
        <>
        <View style={styles.form}>
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
                 autoComplete="username" textContentType="username" returnKeyType="next" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
                 autoComplete={creating ? 'new-password' : 'current-password'}
                 textContentType={creating ? 'newPassword' : 'password'}
                 placeholder={creating ? 'At least 8 characters' : undefined}
                 returnKeyType={creating && signup === 'invite' ? 'next' : 'go'} onSubmitEditing={submit} />
          {creating && signup === 'invite' ? (
            <Field label="Invite code" value={invite} onChangeText={setInvite} autoCapitalize="none" autoCorrect={false}
                   returnKeyType="go" onSubmitEditing={submit} />
          ) : null}
        </View>

        {error ? <View style={styles.error}><Notice text={error} tone="error" /></View> : null}

        <View style={styles.actions}>
          <PillButton label={busy ? 'One moment…' : creating ? 'Create account' : 'Sign in'} onPress={submit} disabled={!canSubmit} />
          {signup && signup !== 'closed' ? (
            <TextButton
              label={creating ? 'I already have an account' : 'New here? Create an account'}
              color={colors.ink2}
              onPress={() => {
                setMode(creating ? 'login' : 'signup');
                setError(null);
              }}
            />
          ) : null}
          {demo ? (
            <TextButton label="Try the demo instead" color={colors.ink2} onPress={() => { setShowForm(false); setError(null); }} />
          ) : null}
        </View>
        </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor={colors.muted} {...props} style={styles.input} />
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
  },
  error: { marginTop: space.md, marginHorizontal: -space.lg },
  actions: { marginTop: space.xl, alignItems: 'flex-start', gap: space.lg },
});
