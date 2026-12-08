import { Platform, View } from 'react-native';
import { Tabs, useIsFocused } from 'expo-router';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import { useWide } from '@/lib/useWide';
import { colors, layout, radius, shadow } from '@/theme';

/** A tab that fails to load (a dropped connection mid-switch) shows a retry screen. */
export const ErrorBoundary = RouteError;

/**
 * Web keeps every visited tab mounted, stacked behind the current one. Take the others out of
 * the page entirely (display: none), so nothing of theirs (Mocha, the composer, a ticked row)
 * can show through, catch a click or join a view transition. State is kept; only this tab shows.
 * On desktop the scene is also the canvas: white paper inset from the window, resting on the rail.
 */
function TabScene({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  const wide = useWide();
  return (
    <View style={[{ flex: 1, display: focused ? 'flex' : 'none' }, wide && styles.canvas]}>{children}</View>
  );
}

const styles = {
  canvas: {
    marginTop: layout.canvasInset,
    marginRight: layout.canvasInset,
    marginBottom: layout.canvasInset,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.bg,
    boxShadow: shadow.canvas,
  },
} as const;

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
        // Desktop: the window is the rail's grey, and each page is a canvas on it (see TabScene).
        sceneStyle: { backgroundColor: wide ? colors.rail : colors.bg },
      }}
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
