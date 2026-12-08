import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, space } from '@/theme';
import { TextButton } from './Form';
import { Display } from './Type';

/** Header for modal sheets: Cancel · Title · Save. */
export function SheetHeader({ title, onSave, saveLabel = 'Save', canSave = true, cancelLabel = 'Cancel' }: {
  title: string;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  cancelLabel?: string;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.side}>
        <TextButton label={cancelLabel} color={colors.ink2} onPress={() => router.back()} />
      </View>
      <Display style={styles.title} numberOfLines={1}>{title}</Display>
      <View style={[styles.side, { alignItems: 'flex-end' }]}>
        {onSave ? <TextButton label={saveLabel} onPress={onSave} disabled={!canSave} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.md,
  },
  side: { width: 80 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, lineHeight: 22, letterSpacing: 0, fontFamily: fonts.sansBold },
});
