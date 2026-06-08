import { useMemo } from 'react';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Mesh, MeshStandardMaterial, Object3D } from 'three';

import { BASE_HEIGHT } from '@/components/tiles/BaseTile';
import { SeededDecorations } from '@/components/tiles/decorations';
import type { TileVariant } from '@/components/tiles/types';
import grassTileGlb from './grass_tile.glb';

type GrassTileModelProps = {
  position: [number, number, number];
  seed: number;
  variant: Extract<
    TileVariant,
    'GrassFlat' | 'GrassLight' | 'GrassDark' | 'GrassFlower' | 'GrassRocky' | 'GrassBush'
  >;
  showDecorations?: boolean;
};

const GRASS_MATERIALS: Record<string, MeshStandardMaterial> = {
  dirt_base: new MeshStandardMaterial({ color: '#8a5a31', roughness: 0.95, flatShading: true }),
};

const VARIANT_GRASS_COLORS: Partial<Record<TileVariant, string>> = {
  GrassFlat: '#76bf43',
  GrassLight: '#98d958',
  GrassDark: '#4f9b3e',
  GrassFlower: '#7cc94b',
  GrassRocky: '#72b846',
  GrassBush: '#69b943',
};

function applyModelMaterials(model: Object3D, variant: TileVariant) {
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.castShadow = false;
    object.receiveShadow = false;
    object.material = object.name === 'grass_top'
      ? new MeshStandardMaterial({
          color: VARIANT_GRASS_COLORS[variant] ?? '#76bf43',
          roughness: 0.9,
          flatShading: true,
        })
      : GRASS_MATERIALS.dirt_base;
  });
}

// ── GLB loading: bypass three.js FileLoader (breaks on iOS file:// URIs) ─────
// Read binary via expo-file-system → base64 → ArrayBuffer → GLTFLoader.parse
const glbCache = new Map<string, GLTF>();
const glbPending = new Map<string, Promise<void>>();

function readGLB(uri: string): GLTF {
  const hit = glbCache.get(uri);
  if (hit) return hit;

  let p = glbPending.get(uri);
  if (!p) {
    p = FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 })
      .then((b64) => {
        const str = atob(b64);
        const buf = new Uint8Array(str.length);
        for (let i = 0; i < str.length; i++) buf[i] = str.charCodeAt(i);
        return new Promise<GLTF>((res, rej) =>
          new GLTFLoader().parse(buf.buffer, '', res, rej)
        );
      })
      .then((gltf) => {
        glbCache.set(uri, gltf);
      });
    glbPending.set(uri, p);
  }
  throw p; // Suspense
}

// ── Asset resolution: Metro number → local URI ────────────────────────────────
const grassAsset = Asset.fromModule(grassTileGlb);
const grassAssetReady = grassAsset.downloadAsync().then(() => grassAsset.localUri!);

export function GrassTileModel({
  position,
  seed,
  variant,
  showDecorations = true,
}: GrassTileModelProps) {
  if (!grassAsset.downloaded) throw grassAssetReady;

  const gltf = readGLB(grassAsset.localUri!);

  const scene = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    applyModelMaterials(cloned, variant);
    return cloned;
  }, [gltf.scene, variant]);

  return (
    <group position={[position[0], position[1] - BASE_HEIGHT / 2, position[2]]}>
      <primitive object={scene} />
      {showDecorations && (
        <group position={[0, BASE_HEIGHT / 2, 0]}>
          <SeededDecorations variant={variant} seed={seed} />
        </group>
      )}
    </group>
  );
}
