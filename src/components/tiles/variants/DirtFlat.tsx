import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function DirtFlat({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#a86f3d" edgeColor="#6b3f22" surfaceType="dirt">
      <SeededDecorations variant="DirtFlat" seed={seed} />
    </BaseTile>
  );
}

