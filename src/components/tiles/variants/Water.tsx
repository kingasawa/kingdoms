import { BaseTile } from '@/components/tiles/BaseTile';
import type { TileVariantProps } from '@/components/tiles/types';

export function Water({ position, renderBase = true }: TileVariantProps) {
  return (
    <BaseTile
      position={position}
      renderBase={renderBase}
      surfaceColor="#3f9fc4"
      edgeColor="#4c3a24"
      surfaceType="dirt"
    >
      <mesh position={[-0.18, 0.162, 0.1]} rotation={[0, 0.35, 0]}>
        <boxGeometry args={[0.32, 0.01, 0.035]} />
        <meshLambertMaterial color="#74c9e6" flatShading />
      </mesh>
      <mesh position={[0.18, 0.163, -0.18]} rotation={[0, -0.55, 0]}>
        <boxGeometry args={[0.24, 0.01, 0.03]} />
        <meshLambertMaterial color="#2f82a4" flatShading />
      </mesh>
    </BaseTile>
  );
}
