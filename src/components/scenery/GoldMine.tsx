import { useMemo } from 'react';
import * as THREE from 'three';

import { TOTAL_H } from '@/components/tiles/GrassTile';
import { type Rng, makeRng, randomRange, randomSign } from '@/game/random';

// Grey stone formation; gold only as solid blocks/chunks (no painted veins).
// Same stone tones as StoneMine so the two mines match.
const DARK_STONE = new THREE.Color('#776e64'); // darker stone (strata bottom)
const STONE_HI = new THREE.Color('#a39a8c');   // lighter stone (strata top)
const GOLD_BRIGHT = new THREE.Color('#ffce45'); // exposed gold blocks + chunks
const GRAVEL = new THREE.Color('#9a9183');
const GRASS_BLEND = new THREE.Color('#6ABF45');

const COLS = 2; // footprint ≈ 2 × 3 tiles
const ROWS = 3;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const tmp = new THREE.Vector3();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();
const cen = new THREE.Vector3();
const col = new THREE.Color();

/** Angular, non-spherical rock chunk (displaced icosahedron, deterministic + seed). */
function makeChunk(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 0); // detail 0 → big angular facets
  const pos = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    tmp.fromBufferAttribute(pos, i);
    d.copy(tmp).normalize();
    const n =
      0.5 * Math.sin(d.x * 3.0 + seed) * Math.cos(d.y * 2.5 + seed * 0.7) +
      0.5 * Math.sin((d.x + d.z) * 2.7 + seed * 1.7);
    tmp.multiplyScalar(1 + n * 0.2); // medium displacement → faceted but not spiky
    pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  return g;
}

/** Per-face stone colour: geological layering by height + gold veins in cracks. */
function colorStone(g: THREE.BufferGeometry, rng: Rng) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  g.computeBoundingBox();
  const minY = g.boundingBox!.min.y;
  const maxY = g.boundingBox!.max.y;
  const span = Math.max(0.001, maxY - minY);
  for (let f = 0; f < pos.count; f += 3) {
    va.fromBufferAttribute(pos, f);
    vb.fromBufferAttribute(pos, f + 1);
    vc.fromBufferAttribute(pos, f + 2);
    cen.copy(va).add(vb).add(vc).multiplyScalar(1 / 3);
    const ly = (cen.y - minY) / span;                       // 0 bottom → 1 top
    const band = 0.5 + 0.5 * Math.sin(cen.y * 6.0);          // strata lines
    col.copy(DARK_STONE).lerp(STONE_HI, Math.min(1, ly * 0.6 + band * 0.25));
    col.offsetHSL(0, 0, (rng() - 0.5) * 0.04);
    for (let k = 0; k < 3; k++) {
      colors[(f + k) * 3] = col.r;
      colors[(f + k) * 3 + 1] = col.g;
      colors[(f + k) * 3 + 2] = col.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Solid vertex colour (gold chunks / crystals), with tiny grain. */
function colorSolid(g: THREE.BufferGeometry, base: THREE.Color, rng: Rng) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    col.copy(base).offsetHSL(0, 0, (rng() - 0.5) * 0.05);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Gravel floor that fades to grass at the edges (vertex colours). */
function buildFloorGeo(rng: Rng): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(COLS, ROWS, 14, 20);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const hx = COLS / 2;
  const hy = ROWS / 2;
  const rings: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < 12; i++) {
    rings.push({
      x: randomSign(rng) * randomRange(rng, 0.6, 1.0) * hx,
      y: randomSign(rng) * randomRange(rng, 0.6, 1.0) * hy,
      r: randomRange(rng, 0.3, 0.8),
    });
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let edge = Math.max(Math.abs(x) / hx, Math.abs(y) / hy);
    edge += 0.16 * Math.sin(x * 6.1 + 2.1) * Math.cos(y * 5.3 + 0.6);
    for (const ring of rings) {
      const dx = x - ring.x;
      const dy = y - ring.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < ring.r * ring.r) edge += (1 - Math.sqrt(d2) / ring.r) * 0.6;
    }
    col.copy(GRASS_BLEND).lerp(GRAVEL, 1 - smooth(0.5, 0.9, edge));
    col.offsetHSL(0, 0, (rng() - 0.5) * 0.05);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Concatenate position/normal/colour of non-indexed parts into one geometry. */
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

/** Build the whole deposit as ONE merged, vertex-coloured geometry. */
function buildGoldDepositGeo(seed: string): THREE.BufferGeometry {
  const rng = makeRng(`${seed}:gold-mine-deposit`);
  const parts: THREE.BufferGeometry[] = [];
  const push = (g: THREE.BufferGeometry) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.computeVertexNormals();
    parts.push(ng);
  };

  // --- central stone formation: 3 angular chunks, offset & non-uniform (asymmetric) ---
  let g = makeChunk(1.0);
  g.scale(0.82, 0.9, 0.74); g.rotateY(0.6); g.translate(0.06, 0.62, -0.12);
  colorStone(g, rng); push(g);

  g = makeChunk(2.3);
  g.scale(0.6, 0.66, 0.56); g.rotateY(-0.4); g.rotateZ(0.2); g.translate(-0.55, 0.44, 0.22);
  colorStone(g, rng); push(g);

  g = makeChunk(3.7);
  g.scale(0.5, 0.5, 0.5); g.rotateY(1.2); g.translate(0.52, 0.34, 0.3);
  colorStone(g, rng); push(g);

  // --- gold blocks emerging from the rock: tapered prisms (trapezoid solids,
  //     flat tops, wider base) — NOT pointed spikes / flat triangles ---
  const goldBlock = (
    rTop: number, rBot: number, h: number,
    px: number, py: number, pz: number, rx: number, rz: number, sides = 6,
  ) => {
    const cg = new THREE.CylinderGeometry(rTop, rBot, h, sides);
    cg.rotateZ(rz); cg.rotateX(rx); cg.translate(px, py, pz);
    colorSolid(cg, GOLD_BRIGHT, rng); push(cg);
  };
  // Laid DOWN (axis ≈ horizontal) and partly embedded, like ore blocks resting on rock.
  goldBlock(0.1, 0.19, 0.6, 0.05, 1.2, 0.06, Math.PI / 2 + 0.12, 0.2);          // lying across the top
  goldBlock(0.07, 0.13, 0.42, -0.48, 0.98, 0.34, Math.PI / 2 - 0.25, -0.5, 5); // lying, left
  goldBlock(0.06, 0.12, 0.36, 0.46, 0.84, -0.26, Math.PI / 2 + 0.3, 0.6, 5);   // lying, right

  // A small gold piece of RANDOM shape: either a rounded chunk or a tapered
  // prism (trapezoid block). Random orientation → varied silhouette.
  const addGoldPiece = (x: number, y: number, z: number, size: number, seed: number) => {
    let g: THREE.BufferGeometry;
    if (rng() < 0.5) {
      g = makeChunk(seed);
      g.scale(size, size * 0.9, size); // rounded
    } else {
      const sides = rng() < 0.5 ? 4 : 6;
      g = new THREE.CylinderGeometry(size * 0.55, size * 0.95, size * 1.7, sides); // trapezoid block
    }
    g.rotateX(rng() * Math.PI);
    g.rotateZ(rng() * Math.PI);
    g.rotateY(rng() * Math.PI);
    g.translate(x, y, z);
    colorSolid(g, GOLD_BRIGHT, rng);
    push(g);
  };

  // --- broken gold pieces around the base (grounded, small, mixed shapes) ---
  for (let i = 0; i < 6; i++) {
    const ang = rng() * Math.PI * 2;
    const r = randomRange(rng, 0.7, 1.4);
    const s = randomRange(rng, 0.12, 0.24);
    addGoldPiece(Math.cos(ang) * r, s * 0.6, Math.sin(ang) * r, s, 10 + i);
  }

  // --- small gold pieces poking OUT of the rock body (mixed shapes) ---
  const nuggets: [number, number, number, number][] = [
    [0.34, 1.02, 0.26, 0.13],
    [-0.4, 0.86, -0.22, 0.11],
    [0.16, 1.34, -0.28, 0.1],
    [-0.26, 1.16, 0.36, 0.12],
    [0.46, 0.72, -0.08, 0.1],
  ];
  nuggets.forEach(([x, y, z, s], i) => addGoldPiece(x, y, z, s, 30 + i * 2.1));

  // --- gravel floor (flat) ---
  const floor = buildFloorGeo(rng);
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, 0.011, 0);
  push(floor);

  return mergeParts(parts);
}

type Props = {
  position?: [number, number, number];
  /** Stable per-user seed. */
  seed?: string;
};

/**
 * Stylized low-poly GOLD ORE DEPOSIT (Clash-of-Clans / Rise-of-Cultures / AoE
 * resource-node style): a dark angular stone formation with gold veins in the
 * cracks, gold crystal spikes erupting from it, and broken gold chunks at the
 * base. ~70% stone / ~30% gold. Output is ONE merged, vertex-coloured mesh
 * (single draw call) — optimised for mobile.
 */
export function GoldMine({ position = [0, 0, 0], seed = 'default-map' }: Props) {
  const instanceSeed = `${seed}:gold-mine:${position.join(',')}`;
  const geo = useMemo(() => buildGoldDepositGeo(instanceSeed), [instanceSeed]);
  const mat = useMemo(
    () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    [],
  );
  return (
    <group position={[position[0], position[1] + TOTAL_H / 2, position[2]]}>
      <mesh geometry={geo} material={mat} />
    </group>
  );
}
