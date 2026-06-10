import { useMemo } from 'react';
import * as THREE from 'three';

import { makeRng } from '@/game/random';

// Sky gradient (horizon → zenith).
const SKY_TOP = new THREE.Color('#4f9fe0');
const SKY_HORIZON = new THREE.Color('#d6eef9');

// Mottled land around the island — grass + dirt + rock patches (vertex colours).
const G_GRASS = new THREE.Color('#5e9e44');
const G_DIRT = new THREE.Color('#8a6b45');
const G_ROCK = new THREE.Color('#8f8478');

const SKY_RADIUS = 150;   // must stay < camera far (300)
const GROUND_SIZE = 80;   // flat base plane around the island
const GROUND_SEG = 40;    // subdivisions → resolution of the mottling
const GROUND_Y = -0.11;   // just below the island tiles (tile bottom ≈ -0.105)

/** Big inward-facing sphere with a vertical colour gradient → stylised sky. */
function buildSkyDome(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(SKY_RADIUS, 24, 16);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(pos.getY(i) / SKY_RADIUS, 0, 1); // 0 horizon → 1 zenith
    c.copy(SKY_HORIZON).lerp(SKY_TOP, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Flat ground plane mottled with grass/dirt/rock via per-vertex colours. */
function buildGroundGeo(seed: string): THREE.BufferGeometry {
  const rng = makeRng(`${seed}:background-ground`);
  const geo = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, GROUND_SEG, GROUND_SEG);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Low-frequency noise → soft blotches (loang lổ), not a hard grid.
    const patch =
      0.6 * Math.sin(x * 0.22 + 1.3) * Math.cos(y * 0.19 + 0.7) +
      0.4 * Math.sin((x + y) * 0.15 + 2.1);
    const t = patch * 0.5 + 0.5; // 0..1 (rock → grass)
    if (t < 0.5) c.copy(G_ROCK).lerp(G_DIRT, t / 0.5);       // rock → dirt
    else c.copy(G_DIRT).lerp(G_GRASS, (t - 0.5) / 0.5);      // dirt → grass
    c.offsetHSL(0, 0, (rng() - 0.5) * 0.05);                  // tiny grain
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Static scenic backdrop: gradient sky dome + flat ground disc. No animation →
 * cheap. The tile map (GrassMap) sits in the centre of this same scene.
 */
type Props = {
  /** Stable per-user seed. */
  seed?: string;
};

export function Background({ seed = 'default-map' }: Props) {
  const skyGeo = useMemo(() => buildSkyDome(), []);
  const groundGeo = useMemo(() => buildGroundGeo(seed), [seed]);

  return (
    <group>
      {/* Sky dome — unlit gradient, drawn first, never blocks other geometry. */}
      <mesh geometry={skyGeo} renderOrder={-1}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} />
      </mesh>

      {/* Mottled ground so the island doesn't float in the void and blends in. */}
      <mesh geometry={groundGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND_Y, 0]}>
        <meshLambertMaterial vertexColors />
      </mesh>
    </group>
  );
}
