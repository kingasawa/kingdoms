import { useMemo } from 'react';

import { makeRng, randomInt, randomRange } from '@/game/random';

import { InstancedPines, type PineInstance } from './InstancedPines';

const CELLS_MIN = 4;   // cells (tiles) per forest patch
const CELLS_MAX = 7;
const TREES_MIN = 3;   // trees scattered per cell
const TREES_MAX = 5;

/** A connected blob of `n` adjacent cells around the origin (random walk growth). */
function randomCluster(n: number, rng: () => number): [number, number][] {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const seen = new Set<string>(['0,0']);
  const list: [number, number][] = [[0, 0]];
  let guard = 0;
  while (list.length < n && guard++ < n * 12) {
    const base = list[Math.floor(rng() * list.length)];
    const d = dirs[Math.floor(rng() * dirs.length)];
    const c: [number, number] = [base[0] + d[0], base[1] + d[1]];
    const key = `${c[0]},${c[1]}`;
    if (!seen.has(key)) {
      seen.add(key);
      list.push(c);
    }
  }
  return list;
}

/**
 * Pick `patches` of the map's corners/edges, and grow a random tree cluster at
 * each. `bound` = how far from centre the anchors sit (keep < map half-extent).
 * `exclude` skips trees that land on a reserved area (e.g. a building/mine).
 */
function buildForests(
  patches: number,
  bound: number,
  seed: string,
  exclude?: (x: number, z: number) => boolean,
): PineInstance[] {
  const rng = makeRng(`${seed}:pine-forest:${patches}:${bound}`);
  // 4 corners + 4 edge midpoints.
  const anchors: [number, number][] = [
    [-bound, -bound], [bound, -bound], [-bound, bound], [bound, bound],
    [0, -bound], [0, bound], [-bound, 0], [bound, 0],
  ];
  // Shuffle, then take the first `patches`.
  for (let i = anchors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [anchors[i], anchors[j]] = [anchors[j], anchors[i]];
  }

  const out: PineInstance[] = [];
  for (const [ax, az] of anchors.slice(0, Math.min(patches, anchors.length))) {
    const cells = randomCluster(randomInt(rng, CELLS_MIN, CELLS_MAX), rng);
    for (const [cx, cz] of cells) {
      const n = randomInt(rng, TREES_MIN, TREES_MAX);
      for (let i = 0; i < n; i++) {
        const x = ax + cx + randomRange(rng, -0.4, 0.4); // jitter within the cell
        const z = az + cz + randomRange(rng, -0.4, 0.4);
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
  }
  return out;
}

type Props = {
  /** How many corner/edge patches to grow (max 8). */
  patches?: number;
  /** Distance of patch anchors from centre (keep below the map half-extent). */
  bound?: number;
  /** Skip trees that land on a reserved area (returns true = no tree there). */
  exclude?: (x: number, z: number) => boolean;
  /** Stable per-user seed. */
  seed?: string;
};

/**
 * Pine forests scattered at a few random corners/edges of the map. Each patch is
 * a random cluster of adjacent tiles. Rendered via InstancedPines (1 draw call).
 */
export function PineForest({ patches = 4, bound = 6, exclude, seed = 'default-map' }: Props) {
  const trees = useMemo(() => buildForests(patches, bound, seed, exclude), [patches, bound, seed, exclude]);
  return <InstancedPines trees={trees} />;
}
