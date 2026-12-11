import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthForm, useServerHealth, type AuthMode } from '@/components/AuthForm';
import { Notice } from '@/components/Chat';
import { FadeIn } from '@/components/Motion';
import { PillButton } from '@/components/Form';
import { Landing } from '@/components/Landing';
import { Caption, Voice } from '@/components/Type';
import { useAuth } from '@/lib/auth';
import { colors, fonts, space, type } from '@/theme';

/**
 * Shown instead of the app until someone signs in. On the web, the public landing page (with
 * logging in and creating an account in dialogs); in the native app, the sign-in screen.
 */
export function SignIn() {
  return Platform.OS === 'web' ? <Landing /> : <NativeSignIn />;
}

/** The native sign-in screen: the form in a narrow column (demo first, then "or", then the account form). */
function NativeSignIn() {
  const insets = useSafeAreaInsets();
  const { startDemo } = useAuth();
  const { signup, demo, serverDown } = useServerHealth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [busy, setBusy] = useState<'demo' | 'form' | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const tryDemo = async () => {
    setBusy('demo');
    setDemoError(null);
    try {
      await startDemo();
    } catch (e) {
      setDemoError((e as Error).message);
      setBusy(null);
    }
  };

  const creating = mode === 'signup';
  const needsInvite = creating && signup === 'invite';

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.narrow, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={styles.column}>
          <FadeIn>
            <Text style={styles.mark}>Mocha</Text>
          </FadeIn>
          <FadeIn delay={60}>
            <Text style={styles.title}>{creating ? 'Create your account' : 'Log in'}</Text>
            {creating ? (
              <Text style={styles.lead}>
                {needsInvite
                  ? 'You need all three: a username, a password, and the invite code you were given.'
                  : 'Choose a username and a password.'}
              </Text>
            ) : (
              <Voice style={styles.tagline}>Your first foster. You’re not alone.</Voice>
            )}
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
                  <Text style={styles.orText}>or</Text>
                  <View style={styles.orLine} />
                </View>
              </View>
            ) : null}
            {demoError ? <FadeIn key={demoError}><View style={styles.notice}><Notice text={demoError} tone="error" /></View></FadeIn> : null}
            <AuthForm
              mode={mode}
              onModeChange={setMode}
              signup={signup}
              disabled={busy === 'demo'}
              onBusyChange={(b) => setBusy(b ? 'form' : null)}
            />
          </FadeIn>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  narrow: { paddingHorizontal: space.lg, flexGrow: 1 },
  column: { width: '100%', maxWidth: 360, alignSelf: 'center' },
  mark: { fontFamily: fonts.voiceBold, ...type.petName, color: colors.ink },
  title: { fontFamily: fonts.display, ...type.display, color: colors.ink, marginTop: space.xl },
  lead: { fontFamily: fonts.sans, ...type.bodySm, color: colors.ink2, marginTop: 8 },
  tagline: { color: colors.ink2, marginTop: 6 },
  notice: { marginTop: space.md, marginHorizontal: -space.lg },
  demo: { marginTop: space.lg },
  demoCaption: { textAlign: 'center', marginTop: 10, color: colors.ink2 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: space.lg },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
  orText: { fontFamily: fonts.sans, ...type.secondary, color: colors.ink2 },
});
