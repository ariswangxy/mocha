import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, space, type } from '@/theme';
import { TextButton } from './Form';
import { Display } from './Type';

/** Header for modal sheets: Cancel · Title · Save. `onCancel` replaces the default, which closes the sheet. */
export function SheetHeader({ title, onSave, saveLabel = 'Save', canSave = true, cancelLabel = 'Cancel', onCancel }: {
  title: string;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.side}>
        <TextButton label={cancelLabel} color={colors.ink2} onPress={onCancel ?? (() => router.back())} />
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
  title: { flex: 1, textAlign: 'center', ...type.section, letterSpacing: 0, fontFamily: fonts.sansBold },
});
