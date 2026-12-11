import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { Notice } from '@/components/Chat';
import { FadeIn } from '@/components/Motion';
import { PillButton } from '@/components/Form';
import { Caption } from '@/components/Type';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, fonts, radius, shadow, space, type } from '@/theme';

type TextInputRef = React.ComponentRef<typeof TextInput>;
export type AuthMode = 'login' | 'signup';
export type Signup = 'open' | 'invite' | 'closed' | null;

/** What the server allows: signing up (open, by invite, or closed), the demo, and whether it answers at all. */
export function useServerHealth() {
  const [signup, setSignup] = useState<Signup>(null);
  const [demo, setDemo] = useState<boolean | null>(null);
  const [serverDown, setServerDown] = useState(false);
  useEffect(() => {
    api
      .health()
      .then((h) => {
        setSignup(h.signup);
        setDemo(h.demo);
      })
      .catch(() => setServerDown(true));
  }, []);
  return { signup, demo, serverDown };
}

/**
 * Colours and faces for the form, so the public landing page can set it in its own palette.
 * Leave it out for the app's own look (the native sign-in screen).
 */
export type AuthTone = {
  ink: string;
  ink2: string;
  muted: string;
  danger: string;
  field: string;
  button: string;
  onButton: string;
  sans: string;
  sansMedium: string;
  /** The ground behind the fields, for the gap between an errored field and its focus ring. */
  paperRing: string;
};

/**
 * The account form: username, password (with its show/hide eye), the invite code when signing up
 * needs one, the submit button and the switch between logging in and creating an account. Problems
 * show under each field once someone has tried to submit, and clear as they type.
 */
export function AuthForm({ mode, onModeChange, signup, disabled, onBusyChange, tone, autoFocus }: {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  signup: Signup;
  /** Something else on the screen is busy (the demo starting): the form waits. */
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  tone?: AuthTone;
  autoFocus?: boolean;
}) {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  const [busy, setBusyState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const usernameField = useRef<TextInputRef>(null);
  const passwordField = useRef<TextInputRef>(null);
  const inviteField = useRef<TextInputRef>(null);
  const setBusy = (b: boolean) => {
    setBusyState(b);
    onBusyChange?.(b);
  };

  const creating = mode === 'signup';
  const needsInvite = creating && signup === 'invite';
  const problems = {
    username: validateUsername(username, creating),
    password: !password ? 'Enter a password' : creating && password.length < 8 ? `${8 - password.length} more character${password.length === 7 ? '' : 's'} needed` : null,
    invite: needsInvite && !invite.trim() ? 'Enter your invite code' : null,
  };
  const valid = !problems.username && !problems.password && !problems.invite;

  const submit = async () => {
    if (busy || disabled) return;
    setTried(true);
    if (!valid) {
      // On the landing page, take them straight to the first field that needs fixing.
      if (tone) {
        const first = (['username', 'password', 'invite'] as const).find((k) => problems[k]);
        if (first) ({ username: usernameField, password: passwordField, invite: inviteField })[first].current?.focus();
      }
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(mode, username.trim(), password, invite.trim() || undefined);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const switchMode = () => {
    onModeChange(creating ? 'login' : 'signup');
    setError(null);
    setTried(false);
  };

  const label = busy ? 'One moment…' : creating ? 'Create account' : 'Continue';
  return (
    <View>
      <View style={styles.fields}>
        <Field ref={usernameField} tone={tone} label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
               autoComplete="username" textContentType="username" returnKeyType="next" autoFocus={autoFocus}
               placeholder={creating ? 'e.g. alex.fosters' : tone ? undefined : 'Username'}
               hint={creating ? 'At least 3 characters, no spaces' : undefined}
               problem={tried ? problems.username : null} />
        <Field ref={passwordField} tone={tone} label="Password" value={password} onChangeText={setPassword} secureTextEntry
               autoComplete={creating ? 'new-password' : 'current-password'}
               textContentType={creating ? 'newPassword' : 'password'}
               placeholder={tone ? undefined : 'Password'}
               hint={creating ? 'At least 8 characters' : undefined}
               problem={tried ? problems.password : null}
               returnKeyType={needsInvite ? 'next' : 'go'} onSubmitEditing={submit} />
        {needsInvite ? (
          <FadeIn>
            <Field ref={inviteField} tone={tone} label="Invite code" value={invite} onChangeText={setInvite} autoCapitalize="none" autoCorrect={false}
                   placeholder={tone ? undefined : 'Invite code'}
                   hint="From whoever shared Mocha with you"
                   problem={tried ? problems.invite : null}
                   returnKeyType="go" onSubmitEditing={submit} />
          </FadeIn>
        ) : null}
      </View>

      {error ? <FadeIn key={error}><View style={[styles.notice, tone && styles.noticeInset]}><Notice text={error} tone="error" /></View></FadeIn> : null}

      <View style={styles.submit}>
        {tone ? (
          <Pressable
            onPress={submit}
            disabled={busy || disabled}
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy || disabled }}
            style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
              styles.toneButton,
              { backgroundColor: tone.button, opacity: busy || disabled ? 0.6 : hovered && !pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
              focused && { outlineColor: tone.ink, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 3 },
            ]}
          >
            <Text style={[styles.toneButtonText, { color: tone.onButton, fontFamily: tone.sansMedium }]}>{label}</Text>
          </Pressable>
        ) : (
          <PillButton label={label} size="lg" block onPress={submit} disabled={busy || disabled} />
        )}
      </View>

      {signup && signup !== 'closed' ? (
        <Text style={[styles.switch, tone && { color: tone.ink2, fontFamily: tone.sans }]}>
          {creating ? 'Already have an account? ' : 'Don’t have an account? '}
          <Text style={[styles.switchLink, tone && { color: tone.ink, fontFamily: tone.sansMedium }]} onPress={switchMode} accessibilityRole="link">
            {creating ? 'Log in' : 'Create your account'}
          </Text>
        </Text>
      ) : null}
    </View>
  );
}

export function validateUsername(raw: string, creating: boolean): string | null {
  const name = raw.trim().toLowerCase();
  if (!name) return 'Enter a username';
  if (!creating) return null;
  if (name.length < 3) return 'At least 3 characters';
  if (name.length > 32) return 'At most 32 characters';
  if (!/^[a-z0-9]/.test(name)) return 'Start with a letter or number';
  if (!/^[a-z0-9_.-]+$/.test(name)) return 'Only letters, numbers, dots, dashes or underscores (no spaces)';
  return null;
}

/** A label above a 46px field with a ring that darkens on focus and turns brick on a problem. */
function Field({ ref, label, hint, problem, onFocus, onBlur, secureTextEntry, tone, ...props }: TextInputProps & { ref?: React.Ref<TextInputRef>; label: string; hint?: string; problem?: string | null; tone?: AuthTone }) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const note = problem ?? hint;
  const ring = tone
    ? // A field with a problem keeps its brick edge; the one the cursor is in also gets a cocoa ring outside it.
      `inset 0 0 0 ${problem || focused ? 1.5 : 1}px ${problem ? tone.danger : focused ? tone.ink : 'rgba(56, 34, 25, 0.22)'}${problem && focused ? `, 0 0 0 3px ${tone.paperRing}, 0 0 0 5px ${tone.ink}` : ''}`
    : problem ? shadow.inputError : focused ? shadow.inputFocus : shadow.input;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, tone && { color: tone.ink, fontFamily: tone.sansMedium }]}>{label}</Text>
      <View>
        <TextInput
          ref={ref}
          placeholderTextColor={tone ? tone.muted : colors.muted}
          // The visible label is a sibling, so name the field itself for screen readers.
          accessibilityLabel={label}
          {...props}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          secureTextEntry={secureTextEntry && hidden}
          style={[
            styles.input,
            tone && { fontFamily: tone.sans, color: tone.ink, backgroundColor: tone.field },
            secureTextEntry && styles.inputWithEye,
            { boxShadow: ring },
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
            <Feather name={hidden ? 'eye' : 'eye-off'} size={18} color={tone ? tone.ink2 : colors.ink2} />
          </Pressable>
        ) : null}
      </View>
      {note ? (
        <FadeIn key={note}>
          <Caption style={[styles.note, tone && { color: tone.ink2, fontFamily: tone.sans }, problem ? { color: tone ? tone.danger : colors.danger } : null]}>{note}</Caption>
        </FadeIn>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { marginTop: space.md, marginHorizontal: -space.lg },
  noticeInset: { marginHorizontal: 0 },
  fields: { marginTop: space.lg, gap: space.md },
  field: { gap: 6 },
  label: { fontFamily: fonts.sansMedium, ...type.bodySm, color: colors.ink },
  input: {
    fontFamily: fonts.sans,
    fontSize: type.body.fontSize,
    color: colors.ink,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    // The ring is the focus cue; hide the browser's own outline (web-only, so not in RN's types).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  inputWithEye: { paddingRight: 46 },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 46, alignItems: 'center', justifyContent: 'center' },
  note: { marginLeft: 2 },
  submit: { marginTop: space.lg },
  toneButton: { height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  toneButtonText: { fontSize: 16, lineHeight: 22 },
  switch: { fontFamily: fonts.sans, ...type.bodySm, color: colors.ink2, textAlign: 'center', marginTop: space.md },
  switchLink: { fontFamily: fonts.sansMedium, color: colors.ink, textDecorationLine: 'underline' },
});
