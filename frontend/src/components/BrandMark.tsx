import { MochaCat } from './MochaCat';

/** Mocha's mark: her head, still. 24px beside the wordmark in the rail. */
export function BrandMark({ size = 24 }: { size?: number }) {
  return <MochaCat size={size} crop="head" still />;
}
