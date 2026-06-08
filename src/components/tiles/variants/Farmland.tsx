import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function Farmland({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#9b6234" edgeColor="#5f371c" surfaceType="dirt">
      <SeededDecorations variant="Farmland" seed={seed} />
    </BaseTile>
  );
}

