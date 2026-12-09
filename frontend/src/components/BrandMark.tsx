import { MochaFigure } from './MochaCat';

/** Mocha's mark: her head, still, `size` px of visible artwork tall. 32px beside the wordmark in the sidebar. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return <MochaFigure height={size} crop="head" still />;
}
