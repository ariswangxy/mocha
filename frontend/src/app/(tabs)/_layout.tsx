import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import { useWide } from '@/lib/useWide';
import { colors, layout, space } from '@/theme';

/** A tab that fails to load (a dropped connection mid-switch) shows a retry screen. */
export const ErrorBoundary = RouteError;

export default function TabsLayout() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  // Desktop: the tab bar becomes the rail. Every tab's content starts at the same left edge (a
  // centred reading column), so titles never jump between tabs; Calendar extends to the right.
  const room = width - layout.sidebar;
  const left = wide ? Math.max(space.md, (room - layout.content) / 2) : 0;
  const right = (name: string) => (wide ? Math.max(space.md, room - left - (name === 'calendar' ? layout.calendar : layout.content)) : 0);
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: colors.bg, paddingLeft: left, paddingRight: right(route.name) },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Mocha' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
    </Tabs>
  );
}
