import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function DirtRocky({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#a66a3a" edgeColor="#664020" surfaceType="dirt">
      <SeededDecorations variant="DirtRocky" seed={seed} />
    </BaseTile>
  );
}

