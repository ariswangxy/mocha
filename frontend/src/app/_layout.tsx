import '../../global.css';
import { ReactNode, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { Slot, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PortalHost } from '@rn-primitives/portal';
// Per-weight imports keep unused font files out of the bundle.
import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium';
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold';
import { Literata_400Regular } from '@expo-google-fonts/literata/400Regular';
import { Literata_600SemiBold } from '@expo-google-fonts/literata/600SemiBold';
import { colors, layout, radius, shadow } from '@/theme';
import { useWide } from '@/lib/useWide';
import { SignIn } from '@/components/SignIn';
import { RouteError } from '@/components/States';
import { Sidebar } from '@/components/TabBar';
import { ConfirmHost } from '@/components/ConfirmHost';
import { AuthProvider, useAuth } from '@/lib/auth';
import { DataProvider, useData } from '@/lib/store';
import { PetProvider } from '@/lib/pet';
import { loadServerUrl } from '@/lib/api';
import { syncNotifications } from '@/lib/notifications';
import { FontGate } from '@/lib/fonts';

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

/**
 * The kitten lab (/lab): an experiment, on the web only, and only in a build made with
 * EXPO_PUBLIC_LAB=1. It needs no account. Every other build never shows it (see app/lab.tsx).
 */
const LAB = process.env.EXPO_PUBLIC_LAB === '1' && Platform.OS === 'web';

/** The app's own faces. The public web landing page has its own (Landing.web.tsx) and loads only those. */
const APP_FONTS = {
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  Literata_400Regular,
  Literata_600SemiBold,
};

export default function RootLayout() {
  const [serverReady, setServerReady] = useState(false);
  useEffect(() => {
    loadServerUrl().finally(() => setServerReady(true));
  }, []);

  if (!serverReady) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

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
  const { state } = useAuth();
  const path = usePathname();
  const lab = LAB && path === '/lab';
  if (Platform.OS !== 'web') return <>{children}</>;
  // Same views either way (only styles change), so resizing never remounts the screen and loses input.
  // The public landing page lays out its own width at every size.
  return (
    <View style={frame.backdrop}>
      <View style={wide || lab || state.status === 'signedOut' ? frame.full : frame.column}>{children}</View>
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
  const path = usePathname();
  if (LAB && path === '/lab') return <Slot />;
  // Sheets lay out their own header and body (ScreenHeader, PageFit), the same as every other screen.
  const sheet = { backgroundColor: colors.bg };
  if (state.status === 'loading') return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  // Signed out on the web: the landing page waits only for its own faces (it holds itself until
  // they're in), so it never waits behind the app's. The app and the native sign-in use the app's.
  if (state.status === 'signedOut')
    return Platform.OS === 'web' ? <SignIn /> : <FontGate fonts={APP_FONTS} ground={colors.bg}><SignIn /></FontGate>;
  return (
    <FontGate fonts={APP_FONTS} ground={colors.bg}>
    <DataProvider key={state.username}>
      <PetProvider>
      <NotificationSync />
      <Shell>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} screenLayout={sheetLayout}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" options={{ presentation: 'modal', contentStyle: sheet }} />
          <Stack.Screen name="event" options={{ presentation: 'modal', contentStyle: sheet }} />
          <Stack.Screen name="task" options={{ presentation: 'modal', contentStyle: sheet }} />
        </Stack>
      </Shell>
      </PetProvider>
    </DataProvider>
    </FontGate>
  );
}

/**
 * Web: a sheet (an editor, the profile) settles in by opacity like a page does (`.mocha-page`,
 * lib/motion.web.ts); the tabs do their own (app/(tabs)/_layout.tsx). Phones present sheets natively.
 */
const sheetLayout =
  Platform.OS === 'web'
    ? ({ route, children }: { route: { name: string }; children: React.ReactElement }) =>
        route.name === '(tabs)' ? children : <View className="mocha-page" style={{ flex: 1 }}>{children}</View>
    : undefined;

/**
 * Desktop: the application shell, laid out once around every route (the tabs, the editors), so
 * moving between pages never moves or resizes either part: the sidebar, `layout.sidebar` wide on
 * the warm-neutral ground, and the main panel, one white canvas inset `layout.canvasInset` from
 * the window's top, right and bottom with the same radius on every page. Each screen lays out
 * its own header and body on the canvas (ScreenHeader, PageFit). Phones and narrower windows: just the screens.
 */
function Shell({ children }: { children: ReactNode }) {
  const wide = useWide();
  return (
    <View style={wide ? shell.ground : shell.fill}>
      {wide ? <Sidebar /> : null}
      <View style={wide ? shell.panel : shell.fill} testID="main-panel">{children}</View>
    </View>
  );
}

const shell = StyleSheet.create({
  fill: { flex: 1 },
  ground: { flex: 1, flexDirection: 'row', backgroundColor: colors.rail },
  panel: {
    flex: 1,
    minWidth: 0,
    marginTop: layout.canvasInset,
    marginRight: layout.canvasInset,
    marginBottom: layout.canvasInset,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.bg,
    boxShadow: shadow.canvas,
  },
});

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
