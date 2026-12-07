import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
// Per-weight imports keep unused font files out of the bundle.
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { Newsreader_400Regular_Italic } from '@expo-google-fonts/newsreader/400Regular_Italic';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { colors } from '@/theme';
import { DataProvider, useData } from '@/lib/store';
import { loadServerUrl } from '@/lib/api';
import { syncNotifications } from '@/lib/notifications';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium,
    DMSans_400Regular,
    DMSans_500Medium,
  });
  const [serverReady, setServerReady] = useState(false);
  useEffect(() => {
    loadServerUrl().finally(() => setServerReady(true));
  }, []);

  if (!fontsLoaded || !serverReady) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <DataProvider>
      <StatusBar style="dark" />
      <NotificationSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="event" options={{ presentation: 'modal' }} />
        <Stack.Screen name="task" options={{ presentation: 'modal' }} />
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
