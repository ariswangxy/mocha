import { memo } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { addDays, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { Replay } from '@/components/Motion';
import { Text } from '@/components/ui/text';
import { today, ymd } from '@/lib/dates';
import Svg, { Path } from 'react-native-svg';
import { cn, focusRing } from '@/lib/utils';
import { colors, motion } from '@/theme';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function monthRange(month: Date) {
  return { start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) };
}

/**
 * A quiet month grid, no box. The selected day is a cocoa disc; today, when not selected, is an
 * `accent-soft` disc in heavier type; days outside the month are `faint`. A day with an event
 * gets one small dot in its category colour.
 */
export const MonthGrid = memo(function MonthGrid({
  month,
  selected,
  marked,
  busy,
  onSelect,
}: {
  month: Date;
  selected: string;
  marked: Map<string, string>;
  busy: Set<string>;
  onSelect: (day: string) => void;
}) {
  const { start, end } = monthRange(month);
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const t = today();

  return (
    <View className="px-2">
      <View className="flex-row pb-2" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} className="text-caption text-ink-2 flex-1 text-center font-medium">
            {w}
          </Text>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} className="flex-row">
          {week.map((d) => {
            const key = ymd(d);
            const inMonth = isSameMonth(d, month);
            const isSel = key === selected;
            const isToday = key === t;
            const dot = marked.get(key);
            return (
              <Pressable
                key={key}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelect(key);
                }}
                accessibilityRole="button"
                accessibilityLabel={format(d, 'EEEE, MMMM d') + (isToday ? ', today' : '') + (busy.has(key) ? ', has events' : '')}
                accessibilityState={{ selected: isSel }}
                aria-selected={isSel}
                className={cn('group flex-1 items-center rounded-lg py-1', focusRing)}
              >
                {/* The chosen day's disc settles into place from a little smaller: the choice lands. */}
                <Replay on={isSel} from={{ scale: isSel ? 0.86 : 1 }} duration={motion.state}>
                  {/* Today wears two small ears: the disc becomes a cat's head. */}
                  {isToday ? (
                    <Svg width={38} height={10} viewBox="0 0 38 10" style={{ position: 'absolute', top: -5 }} pointerEvents="none">
                      <Path d="M7 10 L8.5 1.5 L15 7 Z M31 10 L29.5 1.5 L23 7 Z" fill={isSel ? colors.accent : colors.accentSoft} stroke={isSel ? colors.accent : colors.accentSoft} strokeWidth={2} strokeLinejoin="round" />
                    </Svg>
                  ) : null}
                  <View
                    className={cn(
                      'size-[38px] items-center justify-center rounded-full',
                      isSel ? 'bg-primary' : isToday ? 'bg-secondary' : 'group-active:bg-pressed',
                      Platform.select({ web: cn(!isSel && !isToday && 'group-hover:bg-hover', 'transition-colors duration-150') })
                    )}
                  >
                    <Text
                      className={cn(
                        'text-body-sm',
                        !inMonth && 'text-faint',
                        isToday && 'font-semibold',
                        isSel && 'text-primary-foreground font-medium'
                      )}
                    >
                      {format(d, 'd')}
                    </Text>
                  </View>
                </Replay>
                <View className="mt-[3px] size-1.5 rounded-full" style={{ backgroundColor: dot ?? 'transparent', opacity: inMonth ? 1 : 0.5 }} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});
