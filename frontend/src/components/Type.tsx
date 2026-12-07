import { Text, TextProps, StyleSheet } from 'react-native';
import { colors, fonts } from '@/theme';

/** Large display title, e.g. screen titles. */
export function Display({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.display, style]} />;
}

/** Body text in the companion's voice (the name is historical). */
export function Serif({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.serif, style]} />;
}

/** Sans body: UI and the user's voice. */
export function Body({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.body, style]} />;
}

/** Small uppercase label for sections. */
export function Label({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.label, style]} />;
}

/** Small secondary text. */
export function Caption({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.caption, style]} />;
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: colors.ink, letterSpacing: -0.4 },
  serif: { fontFamily: fonts.voice, fontSize: 17, lineHeight: 25, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.ink2 },
  caption: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.ink2 },
});
