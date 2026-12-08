import { Platform, View } from 'react-native';
import { Tabs, useIsFocused } from 'expo-router';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import { useWide } from '@/lib/useWide';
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
  const wide = useWide();
  // Desktop: the tab bar becomes the rail, and each screen lays out its own column in the white
  // workspace (see PageColumn), so its top bar can run the full width.
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenLayout={Platform.OS === 'web' ? ({ children }) => <TabScene>{children}</TabScene> : undefined}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Chat' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
    </Tabs>
  );
}
