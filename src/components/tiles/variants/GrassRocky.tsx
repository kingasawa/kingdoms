import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function GrassRocky({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#72b846">
      <SeededDecorations variant="GrassRocky" seed={seed} />
    </BaseTile>
  );
}

