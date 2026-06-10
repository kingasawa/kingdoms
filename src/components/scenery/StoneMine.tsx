import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { TOTAL_H } from '@/components/tiles/GrassTile';
import { makeRng, randomInt, randomRange, randomSign } from '@/game/random';

const GRAVEL = new THREE.Color('#9a9183');
const GRASS_BLEND = new THREE.Color('#6ABF45'); // map grass tone, for blending edges
const ROCK_TONES = ['#8a8076', '#9a9183', '#776e64', '#a39a8c'];

const COLS = 2; // footprint = 2 × 3 tiles (6 ô)
const ROWS = 3;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Gravel floor whose edges/corners fade into grass (irregular boundary + random
 * grass rings) so the patch merges with the surrounding grass instead of being a
 * hard, uniform grey square.
 */
function buildFloorGeo(seed: string): THREE.BufferGeometry {
  const rng = makeRng(`${seed}:stone-mine-floor`);
  const geo = new THREE.PlaneGeometry(COLS, ROWS, 16, 24);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const hx = COLS / 2;
  const hy = ROWS / 2;

  // Random grass rings biased toward the edges/corners → grass pockets.
  const rings: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const sx = randomSign(rng);
    const sy = randomSign(rng);
    rings.push({
      x: sx * randomRange(rng, 0.6, 1.0) * hx,
      y: sy * randomRange(rng, 0.6, 1.0) * hy,
      r: randomRange(rng, 0.3, 0.8),
    });
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // 0 in the centre → 1 at the rim, with a wobble so the boundary is irregular.
    let edge = Math.max(Math.abs(x) / hx, Math.abs(y) / hy);
    edge += 0.16 * Math.sin(x * 6.1 + 2.1) * Math.cos(y * 5.3 + 0.6);
    for (const ring of rings) {
      const dx = x - ring.x;
      const dy = y - ring.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < ring.r * ring.r) edge += (1 - Math.sqrt(d2) / ring.r) * 0.6;
    }
    const gravelW = 1 - smooth(0.5, 0.9, edge); // 1 = gravel (centre), 0 = grass (rim)
    c.copy(GRASS_BLEND).lerp(GRAVEL, gravelW);
    c.offsetHSL(0, 0, (rng() - 0.5) * 0.05);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

interface Rock {
  x: number; y: number; z: number; s: number;
  rx: number; ry: number; rz: number;
  color: THREE.Color;
}

/**
 * One low-poly boulder: a subdivided icosahedron displaced by SMOOTH directional
 * noise. Detail 1 → rounded overall form; flatShading (on the material) keeps the
 * facets angular → "vừa tròn vừa góc cạnh". The displacement is a deterministic
 * function of the vertex direction, so duplicated (non-indexed) vertices move
 * identically → no torn/spiky faces.
 */
function buildRockGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 0); // detail 0 → 20 big angular facets
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    d.copy(v).normalize();
    // Deterministic directional noise → irregular but cohesive (no torn faces).
    const n =
      0.55 * Math.sin(d.x * 3.1 + 1.7) * Math.cos(d.y * 2.6 + 0.5) +
      0.45 * Math.sin((d.y + d.z) * 2.3 + 4.2) * Math.cos(d.x * 2.0 + 0.9);
    v.multiplyScalar(1 + n * 0.22); // more irregular → chunkier, angular
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Scatter rocks over the 2×3 footprint, centred on the group origin. */
function buildRocks(seed: string): Rock[] {
  const rng = makeRng(`${seed}:stone-mine-rocks`);
  const out: Rock[] = [];
  const halfC = (COLS - 1) / 2;
  const halfR = (ROWS - 1) / 2;
  const tone = () => new THREE.Color(ROCK_TONES[Math.floor(rng() * ROCK_TONES.length)]);
  const rot = () => rng() * Math.PI * 2;

  // small/medium rocks per cell
  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const cx = col - halfC;
      const cz = row - halfR;
      const n = randomInt(rng, 3, 4); // 3–4 per cell
      for (let i = 0; i < n; i++) {
        const s = randomRange(rng, 0.14, 0.4);
        out.push({
          x: cx + randomRange(rng, -0.35, 0.35),
          z: cz + randomRange(rng, -0.35, 0.35),
          y: s * 0.3,
          s,
          rx: rot(), ry: rot(), rz: rot(),
          color: tone(),
        });
      }
    }
  }
  // a few large boulders anywhere on the patch
  for (let k = 0; k < 4; k++) {
    const s = randomRange(rng, 0.45, 0.75);
    out.push({
      x: randomRange(rng, -0.5, 0.5) * COLS,
      z: randomRange(rng, -0.5, 0.5) * ROWS,
      y: s * 0.3,
      s,
      rx: rot(), ry: rot(), rz: rot(),
      color: tone(),
    });
  }
  return out;
}

type Props = {
  position?: [number, number, number];
  /** Stable per-user seed. */
  seed?: string;
};

/**
 * A stone mine / quarry over a 2×3 tile footprint: a gravel floor plus low-poly
 * boulders. All boulders share one geometry via an InstancedMesh (1 draw call).
 */
export function StoneMine({ position = [0, 0, 0], seed = 'default-map' }: Props) {
  const instanceSeed = `${seed}:stone-mine:${position.join(',')}`;
  const rockGeo = useMemo(() => buildRockGeo(), []);
  const floorGeo = useMemo(() => buildFloorGeo(instanceSeed), [instanceSeed]);
  const rocks = useMemo(() => buildRocks(instanceSeed), [instanceSeed]);
  const rockMat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    rocks.forEach((r, i) => {
      e.set(r.rx, r.ry, r.rz);
      q.setFromEuler(e);
      p.set(r.x, r.y, r.z);
      sc.set(r.s, r.s * 0.8, r.s); // slightly squashed boulders
      m.compose(p, q, sc);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, r.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [rocks]);

  return (
    <group position={[position[0], position[1] + TOTAL_H / 2, position[2]]}>
      {/* gravel floor (2×3) — edges fade into grass to merge with the surroundings */}
      <mesh geometry={floorGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 0]}>
        <meshLambertMaterial vertexColors />
      </mesh>
      {/* boulders */}
      <instancedMesh ref={ref} args={[rockGeo, rockMat, rocks.length]} frustumCulled={false} />
    </group>
  );
}
