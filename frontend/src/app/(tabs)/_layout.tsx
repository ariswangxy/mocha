import { Platform, View } from 'react-native';
import { Tabs, useIsFocused } from 'expo-router';
import { ScreenActive } from '@/components/Motion';
import { RouteError } from '@/components/States';
import { TabBar } from '@/components/TabBar';
import '@/lib/motion';
import { colors } from '@/theme';

/** A tab that fails to load (a dropped connection mid-switch) shows a retry screen. */
export const ErrorBoundary = RouteError;

/**
 * Every visited tab stays mounted behind the current one. Each tab tells its contents whether it
 * is the one showing (ScreenActive), so loops pause while it's hidden. The web also takes the
 * others out of the page entirely (display: none), so nothing of theirs (Mocha, the composer, a
 * ticked row) can show through, catch a click or join a view transition; and the page shown
 * settles in by opacity (`.mocha-page`, lib/motion.web.ts). State is kept; only this tab shows.
 */
function TabScene({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  return (
    <ScreenActive value={focused}>
      {Platform.OS === 'web' ? (
        <View className="mocha-page" style={{ flex: 1, display: focused ? 'flex' : 'none' }}>
          {children}
        </View>
      ) : (
        children
      )}
    </ScreenActive>
  );
}

export default function TabsLayout() {
  // Phones: the bottom bar. Desktop: no bar here; the sidebar and the canvas belong to the app
  // shell (app/_layout.tsx), around every route, and each screen lays out its own column.
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenLayout={({ children }) => <TabScene>{children}</TabScene>}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Chat' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      {/* Her page: desktop only, from the sidebar (phones open her sheet from the header). */}
      <Tabs.Screen name="pet" options={{ title: 'Your foster cat' }} />
      {/* Your account and settings: "Profile" on the phone bar; on desktop, from the account menu. */}
      <Tabs.Screen name="settings" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
