import { type ThreeElements } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber/native';
import { useMemo } from 'react';
import * as THREE from 'three';

import { terrainNoise } from './WavyBoxGeometry';

const TILE = 1;

// Three stacked water layers, light (top) → dark (bottom).
const WATER_TOP = '#5CC0E8'; // light
const WATER_MID = '#2477A6'; // medium
const DEEP_SEA  = '#0E3A56'; // dark deep-sea

// Floating rippling surface skin — light blue, close to the water tone.
const SURFACE_COLOR = '#8AD4EF';

const TOP_H = 0.08;
const MID_H = 0.07;
const BOTTOM_H = 0.06;
const SURFACE_Y = 0.105; // water surface level (top of the top layer)
const TOP_Y    = SURFACE_Y - TOP_H / 2;
const MID_Y    = SURFACE_Y - TOP_H - MID_H / 2;
const BOTTOM_Y = SURFACE_Y - TOP_H - MID_H - BOTTOM_H / 2;

// Ripple tuning. Frequencies are PER WORLD UNIT, so on one continuous surface
// the wave flows seamlessly across every tile instead of repeating per tile.
const RIPPLE_AMP = 0.03;   // overall wave height
const RIPPLE_SPEED = 1.0;  // time multiplier
const SURFACE_TERRAIN = 0.02; // static height variation baked into the surface

// Organic water = sum of directional waves with incommensurate frequencies and
// speeds. Their interference makes crests flow, split and merge instead of
// looking like a repeating grid. Analytic derivatives → cheap normals.
const WAVE_GLSL = /* glsl */ `
vec3 waterWave(vec2 p, float t) {
  float h = 0.0, dx = 0.0, dz = 0.0;
  vec2 dir; float f, a, s, ph, c;
  dir = vec2( 0.95,  0.31); f = 5.0;  a = 0.50; s = 0.90; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  dir = vec2(-0.38,  0.92); f = 7.0;  a = 0.34; s = 1.25; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  dir = vec2( 0.71, -0.71); f = 9.5;  a = 0.22; s = 0.75; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  dir = vec2( 0.20,  0.98); f = 13.0; a = 0.13; s = 1.60; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  return vec3(h, dx, dz) * ${RIPPLE_AMP.toFixed(4)};
}
`;

/**
 * A single continuous rippling water surface. `width`/`depth` let one surface
 * span a whole group of tiles, so the ripple is computed over the group's
 * coordinates (no per-tile looping). Wave runs in the vertex shader (GPU).
 */
export function WaterSurface({ width = 1, depth = 1 }: { width?: number; depth?: number }) {
  const uTime = useMemo(() => ({ value: 0 }), []);

  const geometry = useMemo(() => {
    const segX = Math.max(2, Math.round(width * 8));
    const segZ = Math.max(2, Math.round(depth * 8));
    const g = new THREE.PlaneGeometry(width, depth, segX, segZ);
    g.rotateX(-Math.PI / 2); // lie flat, normal +Y, vertices in XZ
    // Subtle static terrain variation, continuous across the whole surface.
    const pos = g.attributes.position;
    const seed = Math.random() * 100;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrainNoise(pos.getX(i), pos.getZ(i), seed) * SURFACE_TERRAIN);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [width, depth]);

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: SURFACE_COLOR,
      transparent: true,
      opacity: 0.55,
      roughness: 0.12,
      metalness: 0.1,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader =
        `uniform float uTime;\n${WAVE_GLSL}\n` +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
            vec3 _w = waterWave(position.xz, uTime * ${RIPPLE_SPEED.toFixed(2)});
            objectNormal = normalize(vec3(-_w.y, 1.0, -_w.z));`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            transformed.y += _w.x;`,
          );
    };
    m.customProgramCacheKey = () => 'water-flow';
    return m;
  }, [uTime]);

  useFrame((state) => {
    uTime.value = state.clock.elapsedTime;
  });

  return <mesh geometry={geometry} material={material} position={[0, SURFACE_Y + 0.002, 0]} />;
}

type BaseProps = Omit<ThreeElements['group'], 'children'>;

type GroupProps = BaseProps & { cols?: number; rows?: number };

/**
 * A water area rendered as ONE continuous body, not per-tile boxes. Since the
 * layers are transparent, per-tile boxes would let you see the internal faces
 * of neighbouring tiles through them. Merging each layer into a single slab
 * spanning the whole footprint removes those internal faces (and cuts draw
 * calls), under one continuous rippling surface.
 */
export function WaterTilesGroup({ cols = 2, rows = 3, ...props }: GroupProps) {
  const w = cols * TILE;
  const d = rows * TILE;

  return (
    <group {...props}>
      {/* Top — light, most transparent. */}
      <mesh position={[0, TOP_Y, 0]}>
        <boxGeometry args={[w, TOP_H, d]} />
        <meshStandardMaterial color={WATER_TOP} transparent opacity={0.6} roughness={0.15} metalness={0.08} />
      </mesh>
      {/* Middle — medium. */}
      <mesh position={[0, MID_Y, 0]}>
        <boxGeometry args={[w, MID_H, d]} />
        <meshStandardMaterial color={WATER_MID} transparent opacity={0.82} roughness={0.22} metalness={0.05} />
      </mesh>
      {/* Bottom — dark deep-sea, opaque base. */}
      <mesh castShadow receiveShadow position={[0, BOTTOM_Y, 0]}>
        <boxGeometry args={[w, BOTTOM_H, d]} />
        <meshStandardMaterial color={DEEP_SEA} roughness={0.3} metalness={0.05} />
      </mesh>

      {/* One continuous rippling surface over the whole area. */}
      <WaterSurface width={w} depth={d} />
    </group>
  );
}

/** A single 1×1 water tile. */
export function WaterTile(props: BaseProps) {
  return <WaterTilesGroup cols={1} rows={1} {...props} />;
}
