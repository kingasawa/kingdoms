import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function DrySoil({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#c18a4a" edgeColor="#7a4b27" surfaceType="dirt">
      <SeededDecorations variant="DrySoil" seed={seed} />
    </BaseTile>
  );
}

