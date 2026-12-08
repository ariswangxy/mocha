import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import { useWide } from '@/lib/useWide';
import { colors, layout } from '@/theme';

const WIDTH: Record<string, number> = { index: layout.chat, calendar: layout.calendar, tasks: layout.tasks };

/** A tab that fails to load (a dropped connection mid-switch) shows a retry screen. */
export const ErrorBoundary = RouteError;

export default function TabsLayout() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  // Desktop: the tab bar becomes a sidebar, and each screen is centred at a comfortable width.
  const gutter = (name: string) => (wide ? Math.max(0, (width - layout.sidebar - (WIDTH[name] ?? layout.chat)) / 2) : 0);
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: colors.bg, paddingHorizontal: gutter(route.name) },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Mocha' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
    </Tabs>
  );
}
