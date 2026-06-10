import { type ThreeElements } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';

import { makeRng, randomInt } from '@/game/random';

import { buildStonesGeometry } from './StonesGeometry';
import {
  AMP_BOTTOM,
  AMP_DIRT_DARK,
  AMP_GRASS_DIRT,
  AO_BOTTOM,
  DARK_H,
  DARK_Y,
  DIRT_DARK,
  DIRT_LIGHT,
  GRASS_H,
  GRASS_Y,
  LIGHT_H,
  LIGHT_Y,
  TOTAL_H,
  WAVE,
} from './GrassTile';
import { buildWavyBoxGeometry } from './WavyBoxGeometry';

const TILE = 1; // tile footprint (1×1)

const GRASS_BASE = new THREE.Color('#69B943');
const GRASS_WARM = new THREE.Color('#7AC653');
const GRASS_COOL = new THREE.Color('#549E3F');
const GRASS_DRY = new THREE.Color('#8ABF5A');

type GrassColorField = {
  ox: number;
  oz: number;
  phase: number;
};

/** Fills a solid vertex colour on every vertex. */
function bakeSolidColor(geo: THREE.BufferGeometry, hex: string) {
  const col = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

function grassBlend(x: number, z: number, field: GrassColorField): THREE.Color {
  const px = x + field.ox;
  const pz = z + field.oz;
  const broad =
    0.55 * Math.sin(px * 0.42 + field.phase) * Math.cos(pz * 0.36 - field.phase * 0.7) +
    0.45 * Math.sin((px + pz) * 0.25 + field.phase * 1.8);
  const fine =
    0.5 * Math.sin(px * 1.35 + pz * 0.22 + field.phase * 0.4) +
    0.5 * Math.cos(pz * 1.12 - px * 0.18 + field.phase);

  const color = GRASS_BASE.clone();
  color.lerp(GRASS_COOL, THREE.MathUtils.smoothstep(-broad, 0.15, 0.85) * 0.28);
  color.lerp(GRASS_WARM, THREE.MathUtils.smoothstep(broad, 0.2, 0.95) * 0.22);
  color.lerp(GRASS_DRY, THREE.MathUtils.smoothstep(fine, 0.55, 0.95) * 0.08);
  return color;
}

function bakeGrassFieldColor(geo: THREE.BufferGeometry, ox: number, oz: number, field: GrassColorField) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const ao = geo.attributes.color as THREE.BufferAttribute | undefined;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + ox;
    const z = pos.getZ(i) + oz;
    const y = pos.getY(i);
    const color = grassBlend(x, z, field);
    const shade = ao ? ao.getX(i) : 1;
    const sideShade = y < GRASS_H * 0.35 ? 0.92 : 1;

    colors[i * 3] = color.r * shade * sideShade;
    colors[i * 3 + 1] = color.g * shade * sideShade;
    colors[i * 3 + 2] = color.b * shade * sideShade;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function toNonIndexed(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  return geo.index ? geo.toNonIndexed() : geo;
}

/** Concatenates position/normal/colour of several non-indexed geometries into one. */
function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;

  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  let off = 0;

  for (const g of geos) {
    position.set(g.attributes.position.array as ArrayLike<number>, off * 3);
    normal.set(g.attributes.normal.array as ArrayLike<number>, off * 3);
    color.set(g.attributes.color.array as ArrayLike<number>, off * 3);
    off += g.attributes.position.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return merged;
}

type Props = Omit<ThreeElements['group'], 'children'> & {
  /** Number of tiles along X. */
  cols?: number;
  /** Number of tiles along Z. */
  rows?: number;
  /** Stable per-user seed. */
  seed?: string;
};

/**
 * A grid of grass tiles batched into just a few draw calls for the whole map:
 *   1. all tile bodies (grass caps + both dirt layers, baked vertex colours)
 *   2. all grass tufts
 *   3. all pebbles
 * Each tile still gets its own grass tint + random grass/stone density.
 */
export function GrassMap({ cols = 10, rows = 10, seed = 'default-map', ...props }: Props) {
  const { bodies, stones } = useMemo(() => {
    const rng = makeRng(`${seed}:grass-map:${cols}x${rows}`);
    const bodyGeos: THREE.BufferGeometry[] = [];
    const stoneGeos: THREE.BufferGeometry[] = [];
    const halfX = (cols - 1) / 2;
    const halfZ = (rows - 1) / 2;

    for (let gx = 0; gx < cols; gx++) {
      for (let gz = 0; gz < rows; gz++) {
        const ox = (gx - halfX) * TILE;
        const oz = (gz - halfZ) * TILE;
        // Tiny per-tile HSL jitter around the shared base → near-uniform tone.
        const tint = GRASS_BASE.clone().offsetHSL(
          (rng() - 0.5) * 0.015, // hue  ±0.0075
          (rng() - 0.5) * 0.04,  // sat  ±0.02
          (rng() - 0.5) * 0.03,  // light ±0.015
        );
        // Only a few tiles (~12%) have pebbles, and just 1–3 when they do.
        const stoneCount = rng() < 0.12 ? randomInt(rng, 1, 3) : 0;

        // Grass cap — AO baked as vertex colour, then tinted.
        const grass = buildWavyBoxGeometry({
          height: GRASS_H, amplitudeTop: 0, amplitudeBottom: AMP_GRASS_DIRT,
          aoBottom: AO_BOTTOM, ...WAVE,
        });
        multiplyColor(grass, tint);
        grass.translate(ox, GRASS_Y, oz);
        bodyGeos.push(toNonIndexed(grass));

        // Light dirt.
        const light = buildWavyBoxGeometry({
          height: LIGHT_H, amplitudeTop: AMP_GRASS_DIRT, amplitudeBottom: AMP_DIRT_DARK, ...WAVE,
        });
        bakeSolidColor(light, DIRT_LIGHT);
        light.translate(ox, LIGHT_Y, oz);
        bodyGeos.push(toNonIndexed(light));

        // Dark dirt.
        const dark = buildWavyBoxGeometry({
          height: DARK_H, amplitudeTop: AMP_DIRT_DARK, amplitudeBottom: AMP_BOTTOM, ...WAVE,
        });
        bakeSolidColor(dark, DIRT_DARK);
        dark.translate(ox, DARK_Y, oz);
        bodyGeos.push(toNonIndexed(dark));

        // Pebbles (already sit at surfaceY in local space).
        if (stoneCount > 0) {
          const pebbles = buildStonesGeometry({ surfaceY: TOTAL_H / 2, count: stoneCount, rng });
          pebbles.translate(ox, 0, oz);
          stoneGeos.push(pebbles);
        }
      }
    }

    return {
      bodies: mergeGeos(bodyGeos),
      stones: stoneGeos.length ? mergeGeos(stoneGeos) : null,
    };
  }, [cols, rows, seed]);

  return (
    <group {...props}>
      <mesh geometry={bodies}>
        <meshLambertMaterial vertexColors />
      </mesh>
      {stones && (
        <mesh geometry={stones}>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
      )}
    </group>
  );
}
