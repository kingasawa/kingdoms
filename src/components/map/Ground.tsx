import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import {
  AO_BOTTOM,
  DARK_H,
  DIRT_DARK,
  DIRT_LIGHT,
  GRASS_H,
  LIGHT_H,
  TOTAL_H,
} from '@/components/tiles/GrassTile';
import { buildWavyBoxGeometry } from '@/components/tiles/WavyBoxGeometry';
import { PLAYABLE, PLAYABLE_HALF, TILE, TOTAL } from '@/game/map-config';
import { mergeColored, multiplyVertexColor, setVertexColor } from './geometry-utils';

const WILD_GROUND = '#4d7a39'; // darker "wild" land under the border ring
const GRASS_GREEN = '#6ABF45'; // managed grass (uniform tone across all tiles)
const BOUND_COLOR = '#f3e6a6'; // build-limit outline
const BOUND_Y = TOTAL_H + 0.01;

/**
 * One reusable tile block (dark dirt → light dirt → grass cap), baked into a
 * single vertex-coloured geometry. Flat & low-poly (segments=1) so it stays
 * cheap when instanced thousands of times. Bottom sits at y=0.
 */
function buildTileBlock(): THREE.BufferGeometry {
  const dark = setVertexColor(
    buildWavyBoxGeometry({ height: DARK_H, amplitudeBottom: 0, segments: 1 }),
    DIRT_DARK,
  ).translate(0, DARK_H / 2, 0);

  const light = setVertexColor(
    buildWavyBoxGeometry({ height: LIGHT_H, amplitudeBottom: 0, segments: 1 }),
    DIRT_LIGHT,
  ).translate(0, DARK_H + LIGHT_H / 2, 0);

  // Grass cap keeps its baked AO (darker at the dirt seam), tinted green.
  const grass = multiplyVertexColor(
    buildWavyBoxGeometry({ height: GRASS_H, amplitudeBottom: 0, segments: 1, aoBottom: AO_BOTTOM }),
    GRASS_GREEN,
  ).translate(0, DARK_H + LIGHT_H + GRASS_H / 2, 0);

  return mergeColored([dark, light, grass]);
}

function buildBoundary(): THREE.BufferGeometry {
  const h = PLAYABLE_HALF;
  const y = BOUND_Y;
  const pts = [
    -h, y, -h,  h, y, -h,
     h, y, -h,  h, y,  h,
     h, y,  h, -h, y,  h,
    -h, y,  h, -h, y, -h,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

/** 40×40 grid of grass cube tiles, drawn as a single InstancedMesh. */
function TileField() {
  const geometry = useMemo(buildTileBlock, []);
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    [],
  );
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = PLAYABLE * PLAYABLE;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const half = (PLAYABLE - 1) / 2;
    let i = 0;
    for (let ix = 0; ix < PLAYABLE; ix++) {
      for (let iz = 0; iz < PLAYABLE; iz++) {
        m.makeTranslation((ix - half) * TILE, 0, (iz - half) * TILE);
        mesh.setMatrixAt(i++, m);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [count]);

  // Flat tile field: no self-shadowing, so tiles only receive shadows.
  return <instancedMesh ref={ref} args={[geometry, material, count]} receiveShadow />;
}

export function Ground() {
  const boundary = useMemo(buildBoundary, []);

  return (
    <group>
      {/* Whole-map wild ground (under the border decorations and tile field). */}
      <mesh receiveShadow position={[0, -0.1, 0]}>
        <boxGeometry args={[TOTAL * TILE, 0.4, TOTAL * TILE]} />
        <meshStandardMaterial color={WILD_GROUND} />
      </mesh>

      <TileField />

      {/* Build-limit outline at the playable edge. */}
      <lineSegments geometry={boundary}>
        <lineBasicMaterial color={BOUND_COLOR} />
      </lineSegments>
    </group>
  );
}
