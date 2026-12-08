import { Tabs } from 'expo-router';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import { useWide } from '@/lib/useWide';
import { colors } from '@/theme';

/** A tab that fails to load (a dropped connection mid-switch) shows a retry screen. */
export const ErrorBoundary = RouteError;

export default function TabsLayout() {
  const wide = useWide();
  // Desktop: the tab bar becomes the rail, and each screen lays out its own column in the white
  // workspace (see PageColumn), so its top bar can run the full width.
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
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
