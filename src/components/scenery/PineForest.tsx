import { useMemo } from 'react';

import { makeRng, randomInt, randomRange } from '@/game/random';

import { InstancedPines, type PineInstance } from './InstancedPines';

const FOREST_CELLS = 45;
const TREES_MIN = 3;   // trees scattered per cell
const TREES_MAX = 5;

type Cell = [number, number];

function cellKey(x: number, z: number): string {
  return `${x},${z}`;
}

function buildConnectedCells(count: number, rng: () => number): Cell[] {
  const dirs: Cell[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const cells: Cell[] = [[0, 0]];
  const seen = new Set<string>([cellKey(0, 0)]);
  let guard = 0;

  while (cells.length < count && guard++ < count * 80) {
    const base = cells[Math.floor(rng() * cells.length)];
    const dir = dirs[Math.floor(rng() * dirs.length)];
    const next: Cell = [base[0] + dir[0], base[1] + dir[1]];
    const key = cellKey(next[0], next[1]);

    if (seen.has(key)) continue;

    // Bias toward a blob with occasional arms, not a perfectly even disk.
    const dist = Math.abs(next[0]) + Math.abs(next[1]);
    const accept = dist < 4 || rng() > 0.35;
    if (!accept) continue;

    seen.add(key);
    cells.push(next);
  }

  return cells;
}

function normaliseCells(cells: Cell[]): Cell[] {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;

  for (const [x, z] of cells) {
    minX = Math.min(minX, x);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxZ = Math.max(maxZ, z);
  }

  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  return cells.map(([x, z]) => [x - cx, z - cz]);
}

function maxAbsExtent(cells: Cell[]): [number, number] {
  let maxX = 0;
  let maxZ = 0;

  for (const [x, z] of cells) {
    maxX = Math.max(maxX, Math.abs(x));
    maxZ = Math.max(maxZ, Math.abs(z));
  }

  return [maxX, maxZ];
}

/**
 * Builds one 45-cell connected forest blob at a deterministic random location.
 * `bound` = max distance from centre for the blob footprint.
 * `exclude` skips trees that land on a reserved area (e.g. a building/mine).
 */
function buildForestBlob(
  bound: number,
  seed: string,
  center?: [number, number],
  exclude?: (x: number, z: number) => boolean,
): PineInstance[] {
  const rng = makeRng(`${seed}:pine-forest-blob-v2:${FOREST_CELLS}:${bound}`);
  const cells = normaliseCells(buildConnectedCells(FOREST_CELLS, rng));
  const [maxX, maxZ] = maxAbsExtent(cells);
  const anchorLimitX = Math.max(0, bound - maxX - 0.5);
  const anchorLimitZ = Math.max(0, bound - maxZ - 0.5);
  const anchorX = center ? center[0] : randomRange(rng, -anchorLimitX, anchorLimitX);
  const anchorZ = center ? center[1] : randomRange(rng, -anchorLimitZ, anchorLimitZ);
  const out: PineInstance[] = [];

  for (const [cellOffsetX, cellOffsetZ] of cells) {
    const cellX = anchorX + cellOffsetX;
    const cellZ = anchorZ + cellOffsetZ;
    const n = randomInt(rng, TREES_MIN, TREES_MAX);

    for (let i = 0; i < n; i++) {
      const x = cellX + randomRange(rng, -0.38, 0.38);
      const z = cellZ + randomRange(rng, -0.38, 0.38);
      if (exclude && exclude(x, z)) continue;
      out.push({
        x,
        z,
        s: randomRange(rng, 0.5, 0.95),
        r: rng() * Math.PI * 2,
        variant: Math.floor(rng() * 5),
      });
    }
  }

  return out;
}

type Props = {
  /** Max distance of the forest blob from centre. */
  bound?: number;
  /** Optional fixed forest centre, in world X/Z. */
  center?: [number, number];
  /** Skip trees that land on a reserved area (returns true = no tree there). */
  exclude?: (x: number, z: number) => boolean;
  /** Stable per-user seed. */
  seed?: string;
};

/**
 * One connected 45-cell forest blob at a deterministic random map position.
 * Rendered via InstancedPines (one draw call per tree variant).
 */
export function PineForest({ bound = 7, center, exclude, seed = 'default-map' }: Props) {
  const trees = useMemo(() => buildForestBlob(bound, seed, center, exclude), [bound, center, seed, exclude]);
  return <InstancedPines trees={trees} />;
}
