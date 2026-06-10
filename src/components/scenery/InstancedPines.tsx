import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { TOTAL_H } from '@/components/tiles/GrassTile';

const TRUNK = '#6b4a28';
// 5 green variations (dark → light).
const GREENS = ['#356b2c', '#447f38', '#549444', '#65aa52', '#79bd63'];

export interface PineInstance {
  x: number;
  z: number;
  s: number;
  r: number;
  variant?: number;
}

/** To non-indexed + bake a solid vertex colour. */
function coloredNonIndexed(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const col = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Concatenate position/normal/colour of non-indexed geometries into one. */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  for (const p of parts) total += p.attributes.position.count;
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  let off = 0;
  for (const p of parts) {
    position.set(p.attributes.position.array as ArrayLike<number>, off * 3);
    normal.set(p.attributes.normal.array as ArrayLike<number>, off * 3);
    color.set(p.attributes.color.array as ArrayLike<number>, off * 3);
    off += p.attributes.position.count;
    p.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(position, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  m.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return m;
}

interface Layer {
  y: number; radius: number; height: number; seg: number;
  offX: number; offZ: number; tiltX: number; tiltZ: number;
  green: number; seed: number;
}
interface Variant { trunkH: number; rBot: number; rTop: number; lean: number; layers: Layer[] }

// L(y, radius, height, seg, offX, offZ, tiltX, tiltZ, green, seed)
const L = (
  y: number, radius: number, height: number, seg: number,
  offX: number, offZ: number, tiltX: number, tiltZ: number,
  green: number, seed: number,
): Layer => ({ y, radius, height, seg, offX, offZ, tiltX, tiltZ, green, seed });

// 5 unique silhouettes — asymmetric offsets/tilts, varied layer counts.
const VARIANTS: Variant[] = [
  // Tall pine — slim, 4 narrow layers
  { trunkH: 0.5, rBot: 0.11, rTop: 0.08, lean: 0.03, layers: [
    L(0.5, 0.33, 0.44, 7, 0.03, -0.02, 0.04, -0.02, 1, 1.1),
    L(0.72, 0.27, 0.42, 7, -0.03, 0.02, -0.03, 0.02, 2, 2.2),
    L(0.94, 0.2, 0.4, 6, 0.02, 0.01, 0.02, 0, 2, 3.3),
    L(1.14, 0.13, 0.36, 6, -0.01, -0.02, 0, 0.01, 3, 4.4),
  ] },
  // Wide pine — broad, 3 layers, shorter
  { trunkH: 0.3, rBot: 0.12, rTop: 0.09, lean: 0.02, layers: [
    L(0.34, 0.46, 0.36, 8, 0.04, 0.03, 0.03, -0.03, 1, 5.1),
    L(0.58, 0.36, 0.34, 7, -0.04, -0.02, -0.03, 0.02, 2, 6.2),
    L(0.8, 0.24, 0.34, 6, 0.02, -0.03, 0.02, 0.02, 2, 7.3),
  ] },
  // Young pine — small, 2 layers, bright
  { trunkH: 0.2, rBot: 0.09, rTop: 0.07, lean: 0.05, layers: [
    L(0.26, 0.22, 0.3, 6, 0.02, 0.02, 0.04, -0.03, 3, 8.1),
    L(0.46, 0.15, 0.28, 6, -0.02, -0.01, -0.03, 0.02, 4, 9.2),
  ] },
  // Old pine — thick trunk, big gnarled foliage, dark
  { trunkH: 0.46, rBot: 0.15, rTop: 0.1, lean: -0.04, layers: [
    L(0.46, 0.4, 0.4, 7, 0.06, -0.04, 0.05, -0.04, 0, 10.1),
    L(0.66, 0.34, 0.38, 7, -0.06, 0.05, -0.05, 0.05, 1, 11.2),
    L(0.86, 0.26, 0.36, 6, 0.05, 0.02, 0.04, -0.02, 0, 12.3),
    L(1.04, 0.16, 0.34, 6, -0.03, -0.03, -0.02, 0.03, 1, 13.4),
  ] },
  // Bent pine — strong lean
  { trunkH: 0.44, rBot: 0.12, rTop: 0.085, lean: 0.26, layers: [
    L(0.46, 0.32, 0.4, 7, 0.0, 0.0, 0.05, 0.0, 1, 14.1),
    L(0.68, 0.26, 0.38, 7, 0.02, 0.0, 0.0, 0.0, 2, 15.2),
    L(0.88, 0.18, 0.36, 6, 0.03, 0.0, 0.0, 0.0, 2, 16.3),
  ] },
];

/** Build one tree geometry from a variant config (trunk + deformed foliage layers). */
function buildVariantGeo(cfg: Variant): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // trunk (slightly thicker), base at y = 0
  const t = new THREE.CylinderGeometry(cfg.rTop, cfg.rBot, cfg.trunkH, 6);
  t.translate(0, cfg.trunkH / 2, 0);
  parts.push(coloredNonIndexed(t, TRUNK));

  // foliage layers — cones with asymmetric radial wobble (no perfect cones)
  const vv = new THREE.Vector3();
  for (const ly of cfg.layers) {
    const g = new THREE.ConeGeometry(ly.radius, ly.height, ly.seg);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      vv.fromBufferAttribute(pos, i);
      const ang = Math.atan2(vv.z, vv.x);
      const wob = 1 + 0.22 * Math.sin(ang * 3 + ly.seed) + 0.12 * Math.sin(ang * 5 + ly.seed * 1.7);
      vv.x *= wob;
      vv.z *= wob; // apex (x=z=0) stays centred
      pos.setXYZ(i, vv.x, vv.y, vv.z);
    }
    pos.needsUpdate = true;
    g.rotateX(ly.tiltX);
    g.rotateZ(ly.tiltZ);
    g.translate(ly.offX, ly.y, ly.offZ);
    parts.push(coloredNonIndexed(g, GREENS[ly.green]));
  }

  if (cfg.lean) parts.forEach((p) => p.rotateZ(cfg.lean)); // bend the whole tree around its base
  return mergeParts(parts);
}

/**
 * Renders pine trees as InstancedMeshes — one per variant (≤ 5 draw calls for the
 * whole forest, regardless of tree count). Each instance is assigned a random
 * variant so the forest reads as 5 distinct silhouettes, not clones.
 */
export function InstancedPines({ trees }: { trees: PineInstance[] }) {
  const variants = useMemo(() => VARIANTS.map(buildVariantGeo), []);
  const mat = useMemo(
    () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    [],
  );

  // Assign a variant per tree (stable), then group tree indices by variant.
  const groups = useMemo(() => {
    const g: number[][] = variants.map(() => []);
    trees.forEach((tree, i) => g[tree.variant ?? (i % variants.length)].push(i));
    return g;
  }, [trees, variants]);

  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    groups.forEach((idxs, v) => {
      const mesh = refs.current[v];
      if (!mesh) return;
      idxs.forEach((ti, k) => {
        const t = trees[ti];
        e.set(0, t.r, 0);
        q.setFromEuler(e);
        p.set(t.x, 0, t.z);
        s.set(t.s, t.s, t.s);
        m.compose(p, q, s);
        mesh.setMatrixAt(k, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [groups, trees]);

  if (trees.length === 0) return null;

  return (
    <group position={[0, TOTAL_H / 2, 0]}>
      {variants.map((geo, v) =>
        groups[v].length > 0 ? (
          <instancedMesh
            key={v}
            ref={(el) => {
              refs.current[v] = el;
            }}
            args={[geo, mat, groups[v].length]}
            frustumCulled={false}
          />
        ) : null,
      )}
    </group>
  );
}
