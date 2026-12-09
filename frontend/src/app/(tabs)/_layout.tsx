import { Platform, View } from 'react-native';
import { Tabs, useIsFocused } from 'expo-router';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import { colors } from '@/theme';

/** A tab that fails to load (a dropped connection mid-switch) shows a retry screen. */
export const ErrorBoundary = RouteError;

/**
 * Web keeps every visited tab mounted, stacked behind the current one. Take the others out of
 * the page entirely (display: none), so nothing of theirs (Mocha, the composer, a ticked row)
 * can show through, catch a click or join a view transition. State is kept; only this tab shows.
 */
function TabScene({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  return <View style={{ flex: 1, display: focused ? 'flex' : 'none' }}>{children}</View>;
}

export default function TabsLayout() {
  // Phones: the bottom bar. Desktop: no bar here; the sidebar and the canvas belong to the app
  // shell (app/_layout.tsx), around every route, and each screen lays out its own column.
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenLayout={Platform.OS === 'web' ? ({ children }) => <TabScene>{children}</TabScene> : undefined}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Chat' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      {/* Desktop only, from the sidebar: her page and Settings. The phone bar leaves them out (see TabBar); phones use the profile sheet. */}
      <Tabs.Screen name="pet" options={{ title: 'Profile' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
