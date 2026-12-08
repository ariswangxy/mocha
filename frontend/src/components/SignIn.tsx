import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeIn, Notice } from '@/components/Chat';
import { PillButton } from '@/components/Form';
import { Caption } from '@/components/Type';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useWide } from '@/lib/useWide';
import { colors, fonts, glowBackground, gradient, radius, shadow, space, type } from '@/theme';

/**
 * Shown instead of the app until someone signs in. Laid out like Lovable's log-in page: the
 * form in a narrow column (demo first, then "or", then the account form) and, on desktop, the
 * signature glow beside it with a glimpse of Mocha's prompt box.
 */
export function SignIn() {
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const { signIn, startDemo } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [signup, setSignup] = useState<'open' | 'invite' | 'closed' | null>(null);
  const [demo, setDemo] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState<'demo' | 'form' | null>(null);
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
    setBusy('demo');
    setError(null);
    try {
      await startDemo();
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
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
    setBusy('form');
    setError(null);
    try {
      await signIn(mode, username.trim(), password, invite.trim() || undefined);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  const switchMode = () => {
    setMode(creating ? 'login' : 'signup');
    setError(null);
    setTried(false);
  };

  const form = (
    <View style={styles.column}>
      <FadeIn>
        <Text style={styles.mark}>Mocha</Text>
      </FadeIn>
      <FadeIn delay={60}>
        <Text style={styles.title}>{creating ? 'Create your account' : 'Log in'}</Text>
        <Text style={styles.lead}>
          {creating
            ? needsInvite
              ? 'You need all three: a username, a password, and the invite code you were given.'
              : 'Choose a username and a password.'
            : 'Your first foster. You’re not alone.'}
        </Text>
      </FadeIn>

      {serverDown ? (
        <View style={styles.notice}><Notice text="Mocha's server isn't reachable right now. Please try again in a little while." tone="error" /></View>
      ) : null}

      <FadeIn key={mode} delay={120}>
        {demo && !creating ? (
          <View style={styles.demo}>
            <PillButton label={busy === 'demo' ? 'Setting up…' : 'Try the demo'} variant="secondary" size="lg" block onPress={tryDemo} disabled={!!busy} />
            <Caption style={styles.demoCaption}>A sample foster kitten and a real AI. No sign-up.</Caption>
            <View style={styles.or}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.orLine} />
            </View>
          </View>
        ) : null}

        <View style={styles.fields}>
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
                 autoComplete="username" textContentType="username" returnKeyType="next"
                 placeholder={creating ? 'e.g. alex.fosters' : 'Username'}
                 hint={creating ? 'At least 3 characters, no spaces' : undefined}
                 problem={tried ? problems.username : null} />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
                 autoComplete={creating ? 'new-password' : 'current-password'}
                 textContentType={creating ? 'newPassword' : 'password'}
                 placeholder="Password"
                 hint={creating ? 'At least 8 characters' : undefined}
                 problem={tried ? problems.password : null}
                 returnKeyType={needsInvite ? 'next' : 'go'} onSubmitEditing={submit} />
          {needsInvite ? (
            <FadeIn>
              <Field label="Invite code" value={invite} onChangeText={setInvite} autoCapitalize="none" autoCorrect={false}
                     placeholder="Invite code"
                     hint="From whoever shared Mocha with you"
                     problem={tried ? problems.invite : null}
                     returnKeyType="go" onSubmitEditing={submit} />
            </FadeIn>
          ) : null}
        </View>

        {error ? <FadeIn key={error}><View style={styles.notice}><Notice text={error} tone="error" /></View></FadeIn> : null}

        <View style={styles.submit}>
          <PillButton label={busy === 'form' ? 'One moment…' : creating ? 'Create account' : 'Continue'} size="lg" block onPress={submit} disabled={!!busy} />
        </View>

        {signup && signup !== 'closed' ? (
          <Text style={styles.switch}>
            {creating ? 'Already have an account? ' : 'Don’t have an account? '}
            <Text style={styles.switchLink} onPress={switchMode} accessibilityRole="link">
              {creating ? 'Log in' : 'Create your account'}
            </Text>
          </Text>
        ) : null}
      </FadeIn>
    </View>
  );

  if (wide) {
    return (
      <View style={styles.wideScreen}>
        <ScrollView style={styles.wideLeft} contentContainerStyle={styles.wideLeftContent} keyboardShouldPersistTaps="handled">
          {form}
        </ScrollView>
        <View style={styles.panel}>
          <FadeIn delay={200}>
            <View style={styles.preview}>
              <Text style={styles.previewText}>Is it normal that she’s still hiding under the bed?</Text>
              <View style={styles.previewSend}>
                <Feather name="arrow-up" size={18} color={colors.onAccent} />
              </View>
            </View>
          </FadeIn>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.narrow, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
      >
        {form}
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

/** Lovable's input: a label above a 44px pill with an inset shadow; the ring turns blue on focus. */
function Field({ label, hint, problem, onFocus, onBlur, secureTextEntry, ...props }: TextInputProps & { label: string; hint?: string; problem?: string | null }) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const note = problem ?? hint;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          placeholderTextColor={colors.muted}
          {...props}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          secureTextEntry={secureTextEntry && hidden}
          style={[
            styles.input,
            secureTextEntry && styles.inputWithEye,
            { boxShadow: problem ? shadow.inputError : focused ? shadow.inputFocus : shadow.input },
          ]}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={({ pressed, hovered }) => [styles.eye, { opacity: pressed ? 0.5 : hovered ? 0.8 : 1 }]}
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
  narrow: { paddingHorizontal: space.lg, flexGrow: 1 },
  column: { width: '100%', maxWidth: 350, alignSelf: 'center' },
  mark: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.66, color: colors.ink },
  title: { fontFamily: fonts.displayMedium, ...type.headingMd, letterSpacing: -0.6, color: colors.ink, marginTop: space.xl },
  lead: { fontFamily: fonts.sans, ...type.uiSm, color: colors.ink2, marginTop: 6 },
  notice: { marginTop: space.md, marginHorizontal: -space.lg },
  demo: { marginTop: space.lg },
  demoCaption: { textAlign: 'center', marginTop: 10, color: colors.ink2 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.lg },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
  orText: { fontFamily: fonts.sans, fontSize: 11, color: colors.ink2, letterSpacing: 0.4 },
  fields: { marginTop: space.lg, gap: space.md },
  field: { gap: 6 },
  label: { fontFamily: fonts.sansMedium, ...type.ui, color: colors.ink },
  input: {
    fontFamily: fonts.sans,
    ...type.ui,
    color: colors.ink,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    backgroundImage: gradient.input,
    // The ring is the focus cue; hide the browser's own outline (web-only, so not in RN's types).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  inputWithEye: { paddingRight: 44 },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' },
  note: { marginLeft: 16 },
  submit: { marginTop: space.lg },
  switch: { fontFamily: fonts.sans, ...type.uiSm, color: colors.ink2, textAlign: 'center', marginTop: space.md },
  switchLink: { color: colors.ink, textDecorationLine: 'underline' },
  // Desktop: form on the left; the glow panel inset 16px on the right, 12px corners (--radius-hero).
  wideScreen: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  wideLeft: { flex: 1 },
  wideLeftContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.xxl, paddingHorizontal: space.xl },
  panel: {
    flex: 1,
    margin: 16,
    borderRadius: 12,
    backgroundImage: glowBackground,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  // A glimpse of the prompt box, frosted over the glow.
  preview: {
    width: 450,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(10px)' } as object) : null),
    boxShadow: shadow.composer,
  },
  previewText: { flex: 1, fontFamily: fonts.sans, ...type.ui, color: colors.ink },
  previewSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    backgroundImage: gradient.buttonInverse,
    boxShadow: shadow.buttonInverse,
  },
});
