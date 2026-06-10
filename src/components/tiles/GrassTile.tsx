import { type ThreeElements } from '@react-three/fiber';
import { useRef } from 'react';
import { DoubleSide } from 'three';

import { useGrassBladesGeometry } from './GrassBladesGeometry';
import { useStonesGeometry } from './StonesGeometry';
import { useWavyBoxGeometry } from './WavyBoxGeometry';

export const GRASS_COLORS = ['#69B943', '#6FBE48', '#62B53D', '#74C44D'] as const;

export const DIRT_LIGHT = '#A07850';
export const DIRT_DARK  = '#6B4A28';

export const GRASS_H = 0.09;
export const LIGHT_H = 0.07;
export const DARK_H  = 0.05;
export const TOTAL_H = GRASS_H + LIGHT_H + DARK_H;

export const DARK_Y  = -TOTAL_H / 2 + DARK_H / 2;
export const LIGHT_Y = -TOTAL_H / 2 + DARK_H + LIGHT_H / 2;
export const GRASS_Y = -TOTAL_H / 2 + DARK_H + LIGHT_H + GRASS_H / 2;

// Wave amplitude at each layer boundary (must match between adjacent layers)
export const AMP_GRASS_DIRT = 0.028; // grass ↔ light dirt
export const AMP_DIRT_DARK  = 0.022; // light dirt ↔ dark dirt
export const AMP_BOTTOM      = 0;     // tile underside stays flat, like the top surface

export const AO_BOTTOM = 0.35; // darken grass/dirt seam by 35% (baked vertex AO)

// segments: 1 → tiles render flat (no wavy edge), far fewer triangles.
export const WAVE = { frequency: 4, segments: 1 } as const;

type Props = Omit<ThreeElements['group'], 'children'> & {
  color?: string;
  /** Number of grass tufts on the tile (density). */
  grassClusters?: number;
  /** Number of pebbles on the tile (density). */
  stoneCount?: number;
};

export function GrassTile({
  color,
  grassClusters = 12,
  stoneCount = 4,
  ...props
}: Props) {
  const grassColor = useRef(
    color ?? GRASS_COLORS[Math.floor(Math.random() * GRASS_COLORS.length)],
  ).current;

  // amplitudeTop=0 → grass surface stays perfectly flat. Baked AO at the dirt seam.
  const grassGeo = useWavyBoxGeometry({ height: GRASS_H, amplitudeTop: 0,              amplitudeBottom: AMP_GRASS_DIRT, aoBottom: AO_BOTTOM, ...WAVE });
  const lightGeo = useWavyBoxGeometry({ height: LIGHT_H, amplitudeTop: AMP_GRASS_DIRT, amplitudeBottom: AMP_DIRT_DARK,  ...WAVE });
  const darkGeo  = useWavyBoxGeometry({ height: DARK_H,  amplitudeTop: AMP_DIRT_DARK,  amplitudeBottom: AMP_BOTTOM,     ...WAVE });

  // Tufts sit on the flat grass surface (tile-local y = TOTAL_H / 2).
  const bladesGeo = useGrassBladesGeometry({ surfaceY: TOTAL_H / 2, clusters: grassClusters });
  const stonesGeo = useStonesGeometry({ surfaceY: TOTAL_H / 2, count: stoneCount });

  return (
    <group {...props}>
      <mesh castShadow receiveShadow position={[0, GRASS_Y, 0]} geometry={grassGeo}>
        <meshStandardMaterial color={grassColor} vertexColors />
      </mesh>

      {/* Cartoon grass blades — merged into 1 draw call, no shadow casting to stay light */}
      <mesh geometry={bladesGeo}>
        <meshStandardMaterial vertexColors flatShading side={DoubleSide} />
      </mesh>

      {/* Pebbles — merged into 1 draw call, faceted low-poly rocks */}
      <mesh castShadow geometry={stonesGeo}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, LIGHT_Y, 0]} geometry={lightGeo}>
        <meshStandardMaterial color={DIRT_LIGHT} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, DARK_Y, 0]} geometry={darkGeo}>
        <meshStandardMaterial color={DIRT_DARK} />
      </mesh>
    </group>
  );
}
