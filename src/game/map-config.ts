// Logical map dimensions (in tiles). The world is centred on the origin.

export const TILE = 1; // world units per tile

export const PLAYABLE = 40; // buildable area, PLAYABLE × PLAYABLE tiles
export const BORDER = 10; // decorative border ring width, in tiles
export const TOTAL = PLAYABLE + BORDER * 2; // 60 × 60 total

export const PLAYABLE_HALF = (PLAYABLE * TILE) / 2; // 20
export const TOTAL_HALF = (TOTAL * TILE) / 2; // 30

/** World X/Z of the centre of grid index `i` (0..TOTAL). */
export function tileToWorld(i: number): number {
  return (i - TOTAL / 2 + 0.5) * TILE;
}

/** Tile-grid index (0..TOTAL-1) containing a world coordinate, or -1 if outside. */
export function worldToTile(v: number): number {
  const i = Math.floor(v / TILE + TOTAL / 2);
  return i < 0 || i >= TOTAL ? -1 : i;
}

/** Is a world XZ position inside the buildable playable area? */
export function isPlayable(x: number, z: number): boolean {
  return Math.abs(x) <= PLAYABLE_HALF && Math.abs(z) <= PLAYABLE_HALF;
}
