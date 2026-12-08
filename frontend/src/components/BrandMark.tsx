import { View } from 'react-native';
import { PawPrint } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { shadow } from '@/theme';

/**
 * Mocha's mark: a white paw print on a cocoa tile with 8px-ish corners and a faint top light.
 * 24px beside the wordmark in the rail; 44px with a soft halo at the top of the welcome.
 */
export function BrandMark({ size = 24, halo }: { size?: number; halo?: boolean }) {
  return (
    <View
      className="bg-brand items-center justify-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), boxShadow: halo ? shadow.brandHalo : shadow.brand }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon as={PawPrint} size={Math.round(size * 0.56)} strokeWidth={2} className="text-white" />
    </View>
  );
}
