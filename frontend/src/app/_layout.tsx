import { ReactNode, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
// Per-weight imports keep unused font files out of the bundle.
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { colors } from '@/theme';
import { useWide } from '@/lib/useWide';
import { SignIn } from '@/components/SignIn';
import { AuthProvider, useAuth } from '@/lib/auth';
import { DataProvider, useData } from '@/lib/store';
import { loadServerUrl } from '@/lib/api';
import { syncNotifications } from '@/lib/notifications';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_400Regular_Italic,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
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
  if (state.status === 'loading') return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (state.status === 'signedOut') return <SignIn />;
  return (
    <DataProvider key={state.username}>
      <NotificationSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" options={{ presentation: 'modal', contentStyle: sheet }} />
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
