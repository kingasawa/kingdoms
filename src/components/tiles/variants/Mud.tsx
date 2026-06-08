import { BaseTile } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariantProps } from '@/components/tiles/types';

export function Mud({ position, renderBase = true, seed }: TileVariantProps) {
  return (
    <BaseTile position={position} renderBase={renderBase} surfaceColor="#6f4c32" edgeColor="#4a2d1b" surfaceType="dirt">
      <SeededDecorations variant="Mud" seed={seed} />
    </BaseTile>
  );
}

