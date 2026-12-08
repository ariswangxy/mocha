import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn, focusRing } from '@/lib/utils';
import { shadow } from '@/theme';

// Paper held to the door. Multi-layer shadows go through `style`: NativeWind maps a shadow class
// to one native layer.
const note = { boxShadow: shadow.note };

/**
 * Phones: the rescue's latest instruction, pinned under the header where it can't be missed (on
 * desktop it lives in the rail). One line until tapped, so the conversation keeps its room. Cocoa
 * pin, never the caramel magnet: it is the rescue's word, not Mocha's suggestion.
 */
export function RescuePin({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      onPress={() => setOpen((o) => !o)}
      accessibilityRole="button"
      accessibilityLabel={`Pinned by the rescue: ${text}`}
      accessibilityHint={open ? 'Collapses the note' : 'Shows the whole note'}
      accessibilityState={{ expanded: open }}
      className={cn(
        'bg-card mx-6 mb-2 min-h-11 flex-row items-start gap-2 rounded-note px-3.5 py-2 active:opacity-85',
        focusRing
      )}
      style={note}
    >
      <View className="bg-ink mt-[7px] size-2 rounded-full" />
      <Text className="text-body-sm flex-1" numberOfLines={open ? undefined : 1}>
        <Text className="text-secondary text-ink-2 font-medium">Pinned by the rescue  </Text>
        {text}
      </Text>
    </Pressable>
  );
}

/** Phones: the rescue's note couldn't load. Say so, rather than letting it vanish. */
export function RescuePinError({ onRetry }: { onRetry: () => void }) {
  return (
    <View
      className="bg-card mx-6 mb-2 flex-row items-center justify-between gap-2 rounded-note py-1 pl-3.5 pr-1"
      style={note}
      accessibilityRole="alert"
    >
      <View className="flex-row items-center gap-1.5">
        <View className="bg-ink size-2 rounded-full" />
        <Text className="text-secondary text-ink-2 font-medium">Couldn’t load the rescue’s note</Text>
      </View>
      <Button variant="link" size="sm" className="px-3" onPress={onRetry}>
        <Text className="underline">Try again</Text>
      </Button>
    </View>
  );
}
