import { Platform, useWindowDimensions } from 'react-native';
import { layout } from '@/theme';

/** True for a wide web window, which gets the desktop layout. Phones and the native app never do. */
export function useWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= layout.wideMin;
}
