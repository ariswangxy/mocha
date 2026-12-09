import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { colors, space } from '@/theme';
import { useScreenActive } from '@/components/Motion';
import { useReduceMotion } from '@/lib/reduceMotion';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

const WIDTHS = ['62%', '48%', '70%', '40%', '56%'] as const;

/**
 * Placeholder rows while a list loads, so an empty-looking screen never claims there is
 * nothing to do. A slow breath of opacity; still when the system asks for reduced motion.
 */
export function SkeletonRows({ count = 3, inset = space.md }: { count?: number; inset?: number }) {
  const [pulse] = useState(() => new Animated.Value(0.55));
  const reduce = useReduceMotion();
  // Only breathes where it can be seen: a hidden tab's placeholder waits.
  const active = useScreenActive();
  useEffect(() => {
    if (reduce || !active) return;
    const step = (toValue: number) =>
      Animated.timing(pulse, { toValue, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([step(1), step(0.55)]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce, active]);
  return (
    <Animated.View style={{ opacity: pulse }} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[skeleton.row, { paddingHorizontal: inset }, i > 0 && skeleton.divider]}>
          <View style={[skeleton.bar, { width: WIDTHS[i % WIDTHS.length] }]} />
          <View style={[skeleton.bar, skeleton.short]} />
        </View>
      ))}
    </Animated.View>
  );
}

/** A list or screen that couldn't load: what happened, and a way to try again. */
export function LoadError({ message, onRetry, title = "Couldn't load this", inset = space.md }: { message: string; onRetry: () => void | Promise<void>; title?: string; inset?: number }) {
  const [busy, setBusy] = useState(false);
  return (
    <View style={[states.loadError, { paddingHorizontal: inset }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Text className="font-medium">{title}</Text>
      <Text className="text-meta text-ink-2 mb-2">{message}</Text>
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await onRetry();
          } finally {
            setBusy(false);
          }
        }}
      >
        <Text>{busy ? 'Trying…' : 'Try again'}</Text>
      </Button>
    </View>
  );
}

/**
 * Expo Router error boundary: a screen that failed to render or to load its code (a dropped
 * connection while switching tabs) shows this instead of a blank page.
 */
export function RouteError({ retry }: ErrorBoundaryProps) {
  return (
    <View style={states.route}>
      <View style={states.routeInner}>
      <LoadError
        title="Something didn't load"
        message="Check your connection, then try again. Nothing you saved is lost."
        onRetry={() => {
          // A failed code chunk stays failed until the page reloads; native can re-render.
          if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
          else retry();
        }}
      />
      </View>
    </View>
  );
}

const skeleton = StyleSheet.create({
  row: { minHeight: 56, justifyContent: 'center', gap: 8, paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  bar: { height: 10, borderRadius: 5, backgroundColor: colors.accentSoft },
  short: { width: '22%', height: 8 },
});

const states = StyleSheet.create({
  loadError: { alignItems: 'flex-start', gap: 6, paddingHorizontal: space.md, paddingVertical: space.md },
  route: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg, padding: space.lg },
  routeInner: { width: '100%', maxWidth: 360 },
});
