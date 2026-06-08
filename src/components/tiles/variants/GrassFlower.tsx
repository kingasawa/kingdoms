import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function GrassFlower({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#7cc94b">
      <SeededDecorations variant="GrassFlower" seed={seed} />
    </BaseTile>
  );
}

