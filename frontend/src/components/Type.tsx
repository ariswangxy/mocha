import { Text, TextProps, StyleSheet } from 'react-native';
import { colors, fonts, type } from '@/theme';

/** Screen titles. Marked as headings for screen readers. */
export function Display({ style, ...p }: TextProps) {
  return <Text accessibilityRole="header" {...p} style={[styles.display, style]} />;
}

/** Literata, the reading serif. Only for the cat's name and the odd editorial line. */
export function Voice({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.voice, style]} />;
}

/** Body: the interface and the person's own words. */
export function Body({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.body, style]} />;
}

/** Section label: sentence case, medium weight. Marked as a heading. */
export function Label({ style, ...p }: TextProps) {
  return <Text accessibilityRole="header" {...p} style={[styles.label, style]} />;
}

/** Small secondary text. */
export function Caption({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.caption, style]} />;
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.display, ...type.display, color: colors.ink },
  voice: { fontFamily: fonts.voice, ...type.voice, color: colors.ink },
  body: { fontFamily: fonts.sans, ...type.body, color: colors.ink },
  label: { fontFamily: fonts.sansBold, ...type.section, color: colors.ink },
  caption: { fontFamily: fonts.sans, ...type.secondary, color: colors.ink2 },
});
