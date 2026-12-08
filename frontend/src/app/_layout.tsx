import '../../global.css';
import { ReactNode, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PortalHost } from '@rn-primitives/portal';
import { useFonts } from 'expo-font';
// Per-weight imports keep unused font files out of the bundle.
import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium';
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold';
import { Literata_400Regular } from '@expo-google-fonts/literata/400Regular';
import { Literata_600SemiBold } from '@expo-google-fonts/literata/600SemiBold';
import { colors } from '@/theme';
import { useWide } from '@/lib/useWide';
import { SignIn } from '@/components/SignIn';
import { RouteError } from '@/components/States';
import { ConfirmHost } from '@/components/ConfirmHost';
import { AuthProvider, useAuth } from '@/lib/auth';
import { DataProvider, useData } from '@/lib/store';
import { loadServerUrl } from '@/lib/api';
import { syncNotifications } from '@/lib/notifications';

// Web only: the browser's own surfaces (text selection, the caret, scrollbars) in the app's colours.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const css = document.createElement('style');
  css.textContent = [
    `::selection { background: ${colors.accentSoft}; color: ${colors.ink}; }`,
    `* { caret-color: ${colors.ink}; scrollbar-width: thin; scrollbar-color: rgba(46, 33, 26, 0.2) transparent; }`,
    `::-webkit-scrollbar { width: 10px; height: 10px; }`,
    `::-webkit-scrollbar-track { background: transparent; }`,
    `::-webkit-scrollbar-thumb { background: rgba(46, 33, 26, 0.2); border-radius: 999px; border: 3px solid transparent; background-clip: padding-box; }`,
  ].join('\n');
  document.head.appendChild(css);
}

/** Anything that fails to render below here gets a calm retry screen, not a blank page. */
export const ErrorBoundary = RouteError;

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    Literata_400Regular,
    Literata_600SemiBold,
  });
  const [serverReady, setServerReady] = useState(false);
  useEffect(() => {
    loadServerUrl().finally(() => setServerReady(true));
  }, []);

  if (!fontsLoaded || !serverReady) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Frame>
        <Gate />
      </Frame>
      {/* Web: confirmations and notices in the shared Dialog (native keeps the system alert). */}
      {Platform.OS === 'web' ? <ConfirmHost /> : null}
      {/* Where React Native Reusables overlays (menus, popovers, tooltips) render. Keep it last. */}
      <PortalHost />
    </AuthProvider>
  );
}

/**
 * On the web, a medium window (a tablet, a narrow browser) shows Mocha as a phone-width column on
 * a warm backdrop. A wide window gets the whole page: the sign-in page spreads out, and the app
 * gets a sidebar (see TabBar). Phones are unchanged.
 */
function Frame({ children }: { children: ReactNode }) {
  const wide = useWide();
  if (Platform.OS !== 'web') return <>{children}</>;
  // Same views either way (only styles change), so resizing never remounts the screen and loses input.
  return (
    <View style={frame.backdrop}>
      <View style={wide ? frame.full : frame.column}>{children}</View>
    </View>
  );
}

const frame = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.backdrop, alignItems: 'center' },
  full: { flex: 1, width: '100%' },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.bg,
    overflow: 'hidden',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
});

/** The app itself, once someone is signed in. Each account gets fresh client state. */
function Gate() {
  const { state } = useAuth();
  const wide = useWide();
  const { width } = useWindowDimensions();
  // Desktop: the profile and editor sheets keep a form width in the middle of the window.
  const sheet = { backgroundColor: colors.bg, paddingHorizontal: wide ? Math.max(0, (width - 640) / 2) : 0 };
  // The profile is a page about her, not a form: two columns, so it gets more room.
  const profileSheet = { ...sheet, paddingHorizontal: wide ? Math.max(0, (width - 960) / 2) : 0 };
  if (state.status === 'loading') return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (state.status === 'signedOut') return <SignIn />;
  return (
    <DataProvider key={state.username}>
      <NotificationSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" options={{ presentation: 'modal', contentStyle: profileSheet }} />
        <Stack.Screen name="event" options={{ presentation: 'modal', contentStyle: sheet }} />
        <Stack.Screen name="task" options={{ presentation: 'modal', contentStyle: sheet }} />
      </Stack>
    </DataProvider>
  );
}

/** Keeps local reminders in step with the calendar and tasks. */
function NotificationSync() {
  const { versions } = useData();
  useEffect(() => {
    syncNotifications().catch(() => {});
  }, [versions.events, versions.tasks, versions.pet]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNotifications().catch(() => {});
    });
    return () => sub.remove();
  }, []);
  return null;
}
