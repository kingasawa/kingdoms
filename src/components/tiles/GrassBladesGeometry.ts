import { useMemo } from 'react';
import * as THREE from 'three';

import { terrainNoise } from './WavyBoxGeometry';

// Stylized grass tints — close to GRASS_COLORS but a touch more saturated so
// the blades read against the flat grass surface.
const BLADE_GREENS = ['#5BAE3A', '#6FC04A', '#519E33', '#7CC957'];

export interface GrassBladesParams {
  /** Number of tufts (each tuft = a small cluster of leaves). */
  clusters?: number;
  /** Square region (side length) the tufts are scattered over. */
  area?: number;
  /** Y of the grass surface (where blade bases sit), in tile-local space. */
  surfaceY?: number;
  /** Terrain height variation so blades follow the bumpy surface. */
  terrainAmp?: number;
  /** Seed — must match the grass terrain seed so blades sit on the surface. */
  seed?: number;
}

const SEGMENTS = 4; // height segments per blade — enough to read as a soft curve

/**
 * Appends one curved grass blade to the vertex/colour arrays. The spine bends
 * progressively toward a horizontal direction so the tip curves over softly.
 */
function pushBlade(
  positions: number[],
  colors: number[],
  baseX: number,
  baseY: number,
  baseZ: number,
  height: number,
  baseWidth: number,
  maxBend: number,
  bendDirX: number,
  bendDirZ: number,
  color: THREE.Color,
) {
  const axis = new THREE.Vector3(0, 1, 0)
    .cross(new THREE.Vector3(bendDirX, 0, bendDirZ))
    .normalize();
  const widthAxis = new THREE.Vector3(-bendDirZ, 0, bendDirX).normalize();

  const segLen = height / SEGMENTS;
  const dir = new THREE.Vector3(0, 1, 0);
  const spine: THREE.Vector3[] = [new THREE.Vector3(baseX, baseY, baseZ)];

  for (let i = 1; i <= SEGMENTS; i++) {
    dir.applyAxisAngle(axis, maxBend / SEGMENTS);
    spine.push(spine[i - 1].clone().add(dir.clone().multiplyScalar(segLen)));
  }

  const edge = (i: number, sign: number) => {
    const t = i / SEGMENTS;
    const w = (baseWidth * (1 - t)) / 2; // taper to a point at the tip
    return spine[i].clone().add(widthAxis.clone().multiplyScalar(sign * w));
  };

  const tri = (v: THREE.Vector3) => {
    positions.push(v.x, v.y, v.z);
    colors.push(color.r, color.g, color.b);
  };

  for (let i = 0; i < SEGMENTS; i++) {
    const l0 = edge(i, +1);
    const r0 = edge(i, -1);
    const l1 = edge(i + 1, +1);
    const r1 = edge(i + 1, -1);
    tri(l0); tri(r0); tri(l1);
    tri(r0); tri(r1); tri(l1);
  }
}

/**
 * Builds ONE BufferGeometry of all grass tufts for a tile. Each tuft is a small
 * cluster of 4–7 gently curved leaves fanning out from a shared base. Pure
 * function (no hook) so it can be called in a loop when batching a whole map.
 */
export function buildGrassBladesGeometry({
  clusters = 12,
  area = 0.78,
  surfaceY = 0.12,
  terrainAmp = 0,
  seed = 0,
}: GrassBladesParams = {}): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];

  for (let c = 0; c < clusters; c++) {
    const cx = (Math.random() - 0.5) * area;
    const cz = (Math.random() - 0.5) * area;
    const leaves = 4 + Math.floor(Math.random() * 4); // 4–7 leaves (denser tufts)
    const baseAngle = Math.random() * Math.PI * 2;

    for (let l = 0; l < leaves; l++) {
      // Leaves fan out evenly around the tuft, with a little jitter.
      const ang = baseAngle + (l / leaves) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const px = cx + (Math.random() - 0.5) * 0.05;
      const pz = cz + (Math.random() - 0.5) * 0.05;
      const baseY = surfaceY + terrainAmp * terrainNoise(px, pz, seed);

      const height = 0.02 + Math.random() * 0.08; // 0.02–0.10: random short/tall blades
      const baseWidth = 0.02 + Math.random() * 0.015;
      const maxBend = 0.3 + Math.random() * 0.3; // gentle curve
      const color = new THREE.Color(
        BLADE_GREENS[Math.floor(Math.random() * BLADE_GREENS.length)],
      );

      pushBlade(
        positions, colors,
        px, baseY, pz,
        height, baseWidth, maxBend,
        Math.cos(ang), Math.sin(ang),
        color,
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Hook wrapper — memoises {@link buildGrassBladesGeometry} for a single tile. */
export function useGrassBladesGeometry(params: GrassBladesParams = {}): THREE.BufferGeometry {
  const { clusters, area, surfaceY, terrainAmp, seed } = params;
  return useMemo(
    () => buildGrassBladesGeometry(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clusters, area, surfaceY, terrainAmp, seed],
  );
}
