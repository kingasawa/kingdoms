import { useMemo } from 'react';
import * as THREE from 'three';

import { type Rng, makeRng } from '@/game/random';

// Light grey/beige pebble tints.
const STONE_COLORS = ['#CFC9C0', '#DAD4CA', '#C2BCB2', '#E6E1D8'];

export interface StonesParams {
  /** Number of pebbles. Kept low — all merge into a single draw call. */
  count?: number;
  /** Square region (side length) the pebbles are scattered over. */
  area?: number;
  /** Y of the grass surface, in tile-local space. */
  surfaceY?: number;
  /** Deterministic random source for stable maps. */
  rng?: Rng;
}

/**
 * Builds ONE merged BufferGeometry of a few low-poly pebbles scattered on the
 * tile. Each pebble is a randomly squashed/rotated icosahedron (faceted rock
 * look with flatShading). Merged → one draw call for all stones.
 */
export function buildStonesGeometry({
  count = 4,
  area = 0.7,
  surfaceY = 0.105,
  rng = makeRng('stones-default'),
}: StonesParams = {}): THREE.BufferGeometry {
  {
    const positions: number[] = [];
    const colors: number[] = [];

    for (let i = 0; i < count; i++) {
      const r = 0.025 + rng() * 0.03; // 0.025–0.055 radius
      const geo = new THREE.IcosahedronGeometry(r, 0); // 20 faces, non-indexed

      // Random non-uniform squash so pebbles look like worn stones, not balls.
      const sx = 0.8 + rng() * 0.5;
      const sy = 0.5 + rng() * 0.3; // flatter vertically
      const sz = 0.8 + rng() * 0.5;
      const px = (rng() - 0.5) * area;
      const pz = (rng() - 0.5) * area;
      const py = surfaceY + r * sy * 0.45; // sit partly embedded in the grass

      const m = new THREE.Matrix4()
        .makeTranslation(px, py, pz)
        .multiply(new THREE.Matrix4().makeRotationY(rng() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
      geo.applyMatrix4(m);

      const color = new THREE.Color(
        STONE_COLORS[Math.floor(rng() * STONE_COLORS.length)],
      );
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        positions.push(pos.getX(v), pos.getY(v), pos.getZ(v));
        colors.push(color.r, color.g, color.b);
      }
      geo.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    merged.computeVertexNormals();
    return merged;
  }
}

/** Hook wrapper — memoises {@link buildStonesGeometry} for a single tile. */
export function useStonesGeometry(params: StonesParams = {}): THREE.BufferGeometry {
  const { count, area, surfaceY, rng } = params;
  return useMemo(
    () => buildStonesGeometry(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, area, surfaceY, rng],
  );
}
