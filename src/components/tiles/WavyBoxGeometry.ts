import { useMemo } from 'react';
import * as THREE from 'three';

export interface WavyBoxParams {
  width?: number;
  height: number;
  depth?: number;
  /** Wave amplitude on the top edge. 0 = flat (default). */
  amplitudeTop?: number;
  /** Wave amplitude on the bottom edge. */
  amplitudeBottom?: number;
  /** Waves per full perimeter. */
  frequency?: number;
  segments?: number;
  /** Smooth random height variation across the whole TOP face (organic terrain). */
  terrainAmp?: number;
  /** Seed so terrain (and matching blade placement) differs per tile. */
  seed?: number;
  /**
   * Bakes a soft ambient-occlusion gradient: darkens the bottom edge by this
   * fraction (0..1) via vertex colours. Requires `vertexColors` on the material.
   */
  aoBottom?: number;
}

/**
 * Smooth, seamless 2D value in [-1, 1]. Sum of low-frequency sines → no spikes,
 * naturally interpolated. Shared with the grass blades so they sit on the
 * displaced surface instead of floating.
 */
export function terrainNoise(x: number, z: number, seed = 0): number {
  return (
    0.6 * Math.sin(x * 3.1 + seed * 1.3 + 1.7) * Math.cos(z * 2.7 + seed * 0.7 + 0.5) +
    0.4 * Math.sin((x + z) * 2.3 + seed * 2.1 + 4.2)
  );
}

/**
 * Normalised perimeter position t ∈ [0, 1) for a point on the outer edge.
 * Order: front → right → back → left (counter-clockwise from above).
 */
function perimT(x: number, z: number, w: number, d: number): number {
  const P = 2 * (w + d);
  const e = 1e-4;
  if (z > d / 2 - e)  return (x + w / 2) / P;             // front
  if (x > w / 2 - e)  return (w + d / 2 - z) / P;         // right
  if (z < -d / 2 + e) return (w + d + w / 2 - x) / P;     // back
  return (2 * w + d + z + d / 2) / P;                      // left
}

/**
 * Pure builder (no hook) so it can be called in a loop when batching a map.
 */
export function buildWavyBoxGeometry({
  width: w = 1,
  height: h,
  depth: d = 1,
  amplitudeTop: ampTop = 0,
  amplitudeBottom: ampBot = 0.025,
  frequency: freq = 4,
  segments: segs = 8,
  terrainAmp = 0,
  seed = 0,
  aoBottom,
}: WavyBoxParams): THREE.BufferGeometry {
  {
    const geo = new THREE.BoxGeometry(w, h, d, segs, 1, segs);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const e = 1e-4;

    const aoColors =
      aoBottom !== undefined && aoBottom > 0
        ? new Float32Array(pos.count * 3)
        : null;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      const atTop = Math.abs(y - h / 2) < e;
      const atBot = Math.abs(y + h / 2) < e;

      // Bake AO for every vertex: bottom edge darker → soft contact shadow.
      if (aoColors) {
        const shade = atBot ? 1 - aoBottom! : 1;
        aoColors[i * 3] = aoColors[i * 3 + 1] = aoColors[i * 3 + 2] = shade;
      }

      if (!atTop && !atBot) continue;

      const onX = Math.abs(Math.abs(x) - w / 2) < e;
      const onZ = Math.abs(Math.abs(z) - d / 2) < e;
      const onPerim = onX || onZ;

      let dy = 0;
      if (atTop) {
        if (onPerim && ampTop !== 0) {
          dy += ampTop * Math.sin(perimT(x, z, w, d) * freq * Math.PI * 2);
        }
        // Terrain applies to the whole top face (interior + perimeter).
        if (terrainAmp !== 0) dy += terrainAmp * terrainNoise(x, z, seed);
      } else if (onPerim && ampBot !== 0) {
        dy += ampBot * Math.sin(perimT(x, z, w, d) * freq * Math.PI * 2);
      }

      if (dy !== 0) pos.setY(i, y + dy);
    }

    pos.needsUpdate = true;
    if (aoColors) {
      geo.setAttribute('color', new THREE.BufferAttribute(aoColors, 3));
    }
    geo.computeVertexNormals();
    return geo;
  }
}

/** Hook wrapper — memoises {@link buildWavyBoxGeometry} for a single tile. */
export function useWavyBoxGeometry(params: WavyBoxParams): THREE.BufferGeometry {
  const {
    width, height, depth, amplitudeTop, amplitudeBottom,
    frequency, segments, terrainAmp, seed, aoBottom,
  } = params;
  return useMemo(
    () => buildWavyBoxGeometry(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height, depth, amplitudeTop, amplitudeBottom, frequency, segments, terrainAmp, seed, aoBottom],
  );
}
