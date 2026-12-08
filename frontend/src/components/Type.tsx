import { Text, TextProps, StyleSheet } from 'react-native';
import { colors, fonts, type } from '@/theme';

/** Screen and page titles: tight, semibold display type. */
export function Display({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.display, style]} />;
}

/** Body text in the companion's voice (the name is historical). */
export function Serif({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.voice, style]} />;
}

/** Body: UI and the user's voice. */
export function Body({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.body, style]} />;
}

/** Section label: small, medium weight, sentence case (Lovable's eyebrow style). */
export function Label({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.label, style]} />;
}

/** Small secondary text. */
export function Caption({ style, ...p }: TextProps) {
  return <Text {...p} style={[styles.caption, style]} />;
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.display, ...type.displaySm, color: colors.ink },
  voice: { fontFamily: fonts.voice, ...type.body, color: colors.ink },
  body: { fontFamily: fonts.sans, ...type.body, color: colors.ink },
  label: { fontFamily: fonts.sansMedium, ...type.uiSm, color: colors.ink2 },
  caption: { fontFamily: fonts.sans, ...type.caption, color: colors.ink2 },
});
