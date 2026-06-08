import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function DirtCracked({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#9d6638" edgeColor="#653b20" surfaceType="dirt">
      <SeededDecorations variant="DirtCracked" seed={seed} />
    </BaseTile>
  );
}

