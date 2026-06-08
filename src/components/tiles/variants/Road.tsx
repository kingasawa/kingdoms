import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function Road({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#8f6740" edgeColor="#5b381f" surfaceType="dirt">
      <SeededDecorations variant="Road" seed={seed} />
    </BaseTile>
  );
}
