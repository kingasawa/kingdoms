import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { BoxGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Object3D } from 'three';

import {
  BASE_HEIGHT,
  BASE_SIZE,
  SURFACE_SIZE,
  SURFACE_HEIGHT,
  SURFACE_Y,
} from '@/components/tiles/BaseTile';
import { TileFactory } from '@/components/tiles/TileFactory';
import type { TileVariant } from '@/components/tiles/types';
import type { MapTile, TileType } from '@/game/map-data';

type TileMapRendererProps = {
  map: MapTile[][];
  selectedTileId?: string;
};

type RenderTile = MapTile & {
  seed: number;
  variant: TileVariant;
  worldX: number;
  worldZ: number;
};

type TerrainLayer = {
  id: string;
  material: MeshStandardMaterial;
  matrices: Matrix4[];
};

const TILE_VARIANT_COLORS: Record<TileVariant, { surface: string; edge: string }> = {
  GrassFlat: { surface: '#7dce44', edge: '#4a2e14' },
  GrassLight: { surface: '#a2e05c', edge: '#4a2e14' },
  GrassDark: { surface: '#529e40', edge: '#3d2610' },
  GrassFlower: { surface: '#82d14e', edge: '#4a2e14' },
  GrassRocky: { surface: '#76bc48', edge: '#4a2e14' },
  GrassBush: { surface: '#6cbc45', edge: '#3d2610' },
  DirtFlat: { surface: '#a86f3d', edge: '#6b3f22' },
  DirtCracked: { surface: '#9d6638', edge: '#653b20' },
  DirtRocky: { surface: '#a66a3a', edge: '#664020' },
  Farmland: { surface: '#9b6234', edge: '#5f371c' },
  DrySoil: { surface: '#c18a4a', edge: '#7a4b27' },
  Mud: { surface: '#6f4c32', edge: '#4a2d1b' },
  Road: { surface: '#8f6740', edge: '#5b381f' },
  Water: { surface: '#3f9fc4', edge: '#4c3a24' },
};

const GRASS_VARIANT_SET = new Set<TileVariant>([
  'GrassFlat', 'GrassLight', 'GrassDark', 'GrassFlower', 'GrassRocky', 'GrassBush',
]);

// Lip width: how far the grass surface overhangs toward non-grass neighbours
const BLOB_LIP = 0.13;
const BLOB_LIP_H = BLOB_LIP / 2;
const SURF_HALF = SURFACE_SIZE / 2; // 0.52

const DECORATION_RATE_BY_VARIANT: Record<TileVariant, number> = {
  GrassFlat: 0.82,
  GrassLight: 0.88,
  GrassDark: 0.76,
  GrassFlower: 0.92,
  GrassRocky: 0.82,
  GrassBush: 0.78,
  DirtFlat: 0.16,
  DirtCracked: 0.72,
  DirtRocky: 0.7,
  Farmland: 1,
  DrySoil: 0.68,
  Mud: 0.9,
  Road: 1,
  Water: 0,
};

function seededRandom(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function getSeed(tile: MapTile) {
  return tile.x * 928371 + tile.z * 52391;
}

function shouldRenderDecorations(tile: RenderTile) {
  return seededRandom(tile.seed + 811) < DECORATION_RATE_BY_VARIANT[tile.variant];
}

function valueNoise(x: number, z: number, scale: number, salt: number) {
  const cellX = Math.floor(x / scale);
  const cellZ = Math.floor(z / scale);
  const localX = x / scale - cellX;
  const localZ = z / scale - cellZ;
  const smoothX = localX * localX * (3 - 2 * localX);
  const smoothZ = localZ * localZ * (3 - 2 * localZ);
  const a = seededRandom(cellX * 73856093 + cellZ * 19349663 + salt);
  const b = seededRandom((cellX + 1) * 73856093 + cellZ * 19349663 + salt);
  const c = seededRandom(cellX * 73856093 + (cellZ + 1) * 19349663 + salt);
  const d = seededRandom((cellX + 1) * 73856093 + (cellZ + 1) * 19349663 + salt);
  const top = a + (b - a) * smoothX;
  const bottom = c + (d - c) * smoothX;

  return top + (bottom - top) * smoothZ;
}

export function normalizeTileType(oldTile: MapTile): TileType {
  switch (oldTile.type) {
    case 'grass':
    case 'grass_light':
    case 'grass_dark':
    case 'grass_flower':
    case 'grass_rocky':
    case 'grass_bush':
    case 'dirt':
    case 'dirt_cracked':
    case 'dirt_rocky':
    case 'farmland':
    case 'dry_soil':
    case 'mud':
    case 'road':
    case 'water':
      return oldTile.type;
    default:
      return 'grass';
  }
}

function selectProceduralVariant(tile: MapTile): TileVariant {
  const normalizedType = normalizeTileType(tile);
  const roll = seededRandom(getSeed(tile));
  const terrainNoise = valueNoise(tile.x, tile.z, 4, 17);
  const detailNoise = valueNoise(tile.x, tile.z, 2.75, 91);

  if (normalizedType === 'farmland') {
    return 'Farmland';
  }
  if (normalizedType === 'dry_soil') {
    return 'DrySoil';
  }
  if (normalizedType === 'mud') {
    return 'Mud';
  }
  if (normalizedType === 'road') {
    return 'Road';
  }
  if (normalizedType === 'water') {
    return 'Water';
  }
  if (normalizedType === 'dirt' || normalizedType === 'dirt_cracked' || normalizedType === 'dirt_rocky') {
    if (normalizedType === 'dirt_cracked' || detailNoise > 0.72) {
      return 'DirtCracked';
    }
    if (normalizedType === 'dirt_rocky' || terrainNoise > 0.58) {
      return 'DirtRocky';
    }
    return 'DirtFlat';
  }
  if (terrainNoise < 0.13) {
    return detailNoise > 0.55 ? 'DrySoil' : 'DirtFlat';
  }
  if (terrainNoise > 0.84 && detailNoise > 0.54) {
    return 'GrassBush';
  }
  if (normalizedType === 'grass_flower' || (terrainNoise > 0.66 && detailNoise > 0.76)) {
    return 'GrassFlower';
  }
  if (normalizedType === 'grass_rocky' || (terrainNoise < 0.28 && detailNoise > 0.42)) {
    return 'GrassRocky';
  }
  if (normalizedType === 'grass_bush' || (terrainNoise > 0.78 && roll > 0.5)) {
    return 'GrassBush';
  }
  if (normalizedType === 'grass_light' || terrainNoise > 0.55) {
    return 'GrassLight';
  }
  if (normalizedType === 'grass_dark' || terrainNoise < 0.36) {
    return 'GrassDark';
  }
  return 'GrassFlat';
}

function getWorldPosition(tile: MapTile, width: number, height: number) {
  return {
    worldX: tile.x - (width - 1) / 2,
    worldZ: tile.z - (height - 1) / 2,
  };
}

function createMatrix(x: number, y: number, z: number, scale: [number, number, number]) {
  const object = new Object3D();

  object.position.set(x, y, z);
  object.scale.set(...scale);
  object.updateMatrix();
  return object.matrix.clone();
}

function InstancedLayer({ geometry, layer }: { geometry: BoxGeometry; layer: TerrainLayer }) {
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;

    if (!mesh) {
      return;
    }

    layer.matrices.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [layer.matrices]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, layer.material, layer.matrices.length]}
      count={layer.matrices.length}
    />
  );
}

function SelectedTileHighlight({ tile }: { tile: RenderTile }) {
  return (
    <mesh position={[tile.worldX, BASE_HEIGHT / 2 + SURFACE_HEIGHT + 0.04, tile.worldZ]}>
      <boxGeometry args={[1.04, 0.035, 1.04]} />
      <meshStandardMaterial
        color="#f6e66d"
        emissive="#f6d84a"
        emissiveIntensity={0.5}
        opacity={0.55}
        transparent
      />
    </mesh>
  );
}

export const TileMapRenderer = memo(function TileMapRenderer({ map, selectedTileId }: TileMapRendererProps) {
  const width = map[0]?.length ?? 0;
  const height = map.length;

  const renderTiles = useMemo<RenderTile[]>(
    () =>
      map.flatMap((row) =>
        row.map((tile) => {
          const position = getWorldPosition(tile, width, height);

          return {
            ...tile,
            ...position,
            seed: getSeed(tile),
            variant: selectProceduralVariant(tile),
          };
        })
      ),
    [height, map, width]
  );

  const selectedTile = useMemo(
    () => renderTiles.find((tile) => tile.id === selectedTileId),
    [renderTiles, selectedTileId]
  );

  const { geometry, layers } = useMemo(() => {
    const boxGeometry = new BoxGeometry(1, 1, 1);
    const terrainLayers: TerrainLayer[] = [];

    const addLayer = (
      id: string,
      color: string,
      matrices: Matrix4[],
      roughness = 0.95
    ) => {
      if (matrices.length === 0) {
        return;
      }

      terrainLayers.push({
        id,
        material: new MeshStandardMaterial({ color, roughness, flatShading: true }),
        matrices,
      });
    };

    addLayer(
      'base',
      '#8a5a31',
      renderTiles
        .map((tile) =>
          createMatrix(tile.worldX, 0, tile.worldZ, [BASE_SIZE, BASE_HEIGHT, BASE_SIZE])
        )
    );
    addLayer(
      'front-side',
      '#6c4324',
      renderTiles
        .map((tile) =>
          createMatrix(tile.worldX, 0.005, tile.worldZ + BASE_SIZE / 2 + 0.006, [
            BASE_SIZE,
            BASE_HEIGHT * 0.92,
            0.018,
          ])
        )
    );
    addLayer(
      'right-side',
      '#58351d',
      renderTiles
        .map((tile) =>
          createMatrix(tile.worldX + BASE_SIZE / 2 + 0.006, 0.005, tile.worldZ, [
            0.018,
            BASE_HEIGHT * 0.92,
            BASE_SIZE,
          ])
        )
    );
    addLayer(
      'back-side',
      '#7b4d2a',
      renderTiles
        .map((tile) =>
          createMatrix(tile.worldX, 0.005, tile.worldZ - BASE_SIZE / 2 - 0.006, [
            BASE_SIZE,
            BASE_HEIGHT * 0.92,
            0.018,
          ])
        )
    );
    addLayer(
      'left-side',
      '#4d2f1a',
      renderTiles
        .map((tile) =>
          createMatrix(tile.worldX - BASE_SIZE / 2 - 0.006, 0.005, tile.worldZ, [
            0.018,
            BASE_HEIGHT * 0.92,
            BASE_SIZE,
          ])
        )
    );

    // O(1) neighbour lookup for blob edge detection
    const tileIdx = new Map(renderTiles.map(t => [`${t.x},${t.z}`, t]));
    const adj = (x: number, z: number): RenderTile | undefined => tileIdx.get(`${x},${z}`);
    const isG = (t?: RenderTile): boolean => t != null && GRASS_VARIANT_SET.has(t.variant);

    Object.entries(TILE_VARIANT_COLORS).forEach(([variant, colors]) => {
      const tiles = renderTiles.filter((tile) => tile.variant === variant);

      addLayer(
        `${variant}-edge`,
        colors.edge,
        tiles.map((tile) =>
          createMatrix(tile.worldX, BASE_HEIGHT / 2 + 0.008, tile.worldZ, [
            SURFACE_SIZE * 0.98,
            0.025,
            SURFACE_SIZE * 0.98,
          ])
        )
      );
      addLayer(
        `${variant}-top`,
        colors.surface,
        tiles.map((tile) =>
          createMatrix(tile.worldX, SURFACE_Y, tile.worldZ, [SURFACE_SIZE, SURFACE_HEIGHT, SURFACE_SIZE])
        ),
        0.9
      );

      // ── Blob edges: grass tiles extend toward non-grass neighbours ──────────
      if (GRASS_VARIANT_SET.has(variant as TileVariant)) {
        // 4 cardinal lips
        addLayer(`${variant}-lip-n`, colors.surface,
          tiles.filter(t => !isG(adj(t.x, t.z - 1)))
            .map(t => createMatrix(t.worldX, SURFACE_Y + 0.003, t.worldZ - SURF_HALF - BLOB_LIP_H,
              [SURFACE_SIZE, SURFACE_HEIGHT, BLOB_LIP])), 0.9);
        addLayer(`${variant}-lip-s`, colors.surface,
          tiles.filter(t => !isG(adj(t.x, t.z + 1)))
            .map(t => createMatrix(t.worldX, SURFACE_Y + 0.003, t.worldZ + SURF_HALF + BLOB_LIP_H,
              [SURFACE_SIZE, SURFACE_HEIGHT, BLOB_LIP])), 0.9);
        addLayer(`${variant}-lip-e`, colors.surface,
          tiles.filter(t => !isG(adj(t.x + 1, t.z)))
            .map(t => createMatrix(t.worldX + SURF_HALF + BLOB_LIP_H, SURFACE_Y + 0.003, t.worldZ,
              [BLOB_LIP, SURFACE_HEIGHT, SURFACE_SIZE])), 0.9);
        addLayer(`${variant}-lip-w`, colors.surface,
          tiles.filter(t => !isG(adj(t.x - 1, t.z)))
            .map(t => createMatrix(t.worldX - SURF_HALF - BLOB_LIP_H, SURFACE_Y, t.worldZ,
              [BLOB_LIP, SURFACE_HEIGHT, SURFACE_SIZE])), 0.9);

        // 4 diagonal corners: convex (both cardinals exposed) OR concave (both cardinals grass, diagonal not)
        (['nw', 'ne', 'sw', 'se'] as const).forEach((dir) => {
          const dx = dir.includes('e') ? 1 : -1;
          const dz = dir.includes('s') ? 1 : -1;
          addLayer(`${variant}-corner-${dir}`, colors.surface,
            tiles.filter(t => {
              const cN = isG(adj(t.x, t.z + dz));      // cardinal N or S
              const cE = isG(adj(t.x + dx, t.z));      // cardinal E or W
              const cD = isG(adj(t.x + dx, t.z + dz)); // diagonal
              return (!cN && !cE) || (cN && cE && !cD); // convex OR concave fill
            })
            .map(t => createMatrix(
              t.worldX + dx * (SURF_HALF + BLOB_LIP_H),
              SURFACE_Y + 0.003,
              t.worldZ + dz * (SURF_HALF + BLOB_LIP_H),
              [BLOB_LIP, SURFACE_HEIGHT, BLOB_LIP],
            )), 0.9);
        });
      }
    });

    return {
      geometry: boxGeometry,
      layers: terrainLayers,
    };
  }, [renderTiles]);

  return (
    <group>
      {layers.map((layer) => (
        <InstancedLayer key={layer.id} geometry={geometry} layer={layer} />
      ))}

      {renderTiles.map((tile) =>
        shouldRenderDecorations(tile) ? (
          <TileFactory
            key={`${tile.id}-${tile.variant}`}
            variant={tile.variant}
            position={[tile.worldX, 0, tile.worldZ]}
            renderBase={false}
            seed={tile.seed}
          />
        ) : null
      )}

      {selectedTile && <SelectedTileHighlight tile={selectedTile} />}
    </group>
  );
});
