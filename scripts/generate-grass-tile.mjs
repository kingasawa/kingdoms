/**
 * Generates grass_tile.glb — a tile model matching BaseTile geometry.
 * The GLB has two named meshes that GrassTileModel.tsx targets:
 *   - "dirt_base"  → receives brown material
 *   - "grass_top"  → receives the variant-specific green material
 *
 * Run: node scripts/generate-grass-tile.mjs
 */

// GLTFExporter uses FileReader (browser-only) — polyfill for Node.js
globalThis.FileReader = class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.();
    });
  }
};

import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Scene,
} from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Must match src/components/tiles/BaseTile.tsx constants
const BASE_SIZE     = 1;
const BASE_HEIGHT   = 0.22;
const SURFACE_SIZE  = 1.04;
const SURFACE_HEIGHT = 0.04;
const SURFACE_Y     = 0.13;

function mesh(name, geo, color, roughness = 0.95) {
  const m = new Mesh(geo, new MeshStandardMaterial({ color, roughness, flatShading: true }));
  m.name = name;
  return m;
}

function buildTile() {
  const root = new Group();
  root.name = 'grass_tile';

  // ── Base block ─────────────────────────────────────────────────────────────
  const base = mesh('dirt_base',
    new BoxGeometry(BASE_SIZE, BASE_HEIGHT, BASE_SIZE),
    0x8a5a31);
  root.add(base);

  // Side detail strips (front / right / back / left)
  const front = mesh('dirt_front',
    new BoxGeometry(BASE_SIZE, BASE_HEIGHT * 0.92, 0.018), 0x6c4324, 1);
  front.position.set(0, 0.005, BASE_SIZE / 2 + 0.006);
  root.add(front);

  const right = mesh('dirt_right',
    new BoxGeometry(0.018, BASE_HEIGHT * 0.92, BASE_SIZE), 0x58351d, 1);
  right.position.set(BASE_SIZE / 2 + 0.006, 0.005, 0);
  root.add(right);

  const back = mesh('dirt_back',
    new BoxGeometry(BASE_SIZE, BASE_HEIGHT * 0.92, 0.018), 0x7b4d2a, 1);
  back.position.set(0, 0.005, -(BASE_SIZE / 2 + 0.006));
  root.add(back);

  const left = mesh('dirt_left',
    new BoxGeometry(0.018, BASE_HEIGHT * 0.92, BASE_SIZE), 0x4d2f1a, 1);
  left.position.set(-(BASE_SIZE / 2 + 0.006), 0.005, 0);
  root.add(left);

  // Bottom chamfer
  const bottom = mesh('dirt_bottom',
    new BoxGeometry(BASE_SIZE * 0.94, 0.045, BASE_SIZE * 0.94), 0x5d3a1f, 1);
  bottom.position.set(0, -BASE_HEIGHT / 2 - 0.018, 0);
  root.add(bottom);

  // ── Surface ────────────────────────────────────────────────────────────────
  // Edge ring between base and grass top
  const edgeRing = mesh('grass_edge',
    new BoxGeometry(SURFACE_SIZE * 0.98, 0.024, SURFACE_SIZE * 0.98), 0x5d3a1f);
  edgeRing.position.set(0, BASE_HEIGHT / 2 + 0.008, 0);
  root.add(edgeRing);

  // Grass top — GrassTileModel.applyModelMaterials() targets this name
  const grassTop = mesh('grass_top',
    new BoxGeometry(SURFACE_SIZE, SURFACE_HEIGHT, SURFACE_SIZE), 0x76bf43, 0.9);
  grassTop.position.set(0, SURFACE_Y, 0);
  root.add(grassTop);

  return root;
}

// ── Export ──────────────────────────────────────────────────────────────────
const scene = new Scene();
scene.add(buildTile());

const exporter = new GLTFExporter();
exporter.parse(
  scene,
  (glb) => {
    const out = join(__dirname, '..', 'src', 'components', 'tiles', 'grass_tile.glb');
    writeFileSync(out, Buffer.from(glb));
    console.log(`✅  grass_tile.glb written — ${glb.byteLength} bytes`);
  },
  (err) => {
    console.error('❌  GLTFExporter error:', err);
    process.exit(1);
  },
  { binary: true },
);
