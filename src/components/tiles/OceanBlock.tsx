import { useFrame } from '@react-three/fiber/native';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

const TAU = Math.PI * 2;

/**
 * Procedural water texture (DataTexture so it works on native + web, no DOM).
 * Bright cartoon blue with soft, seamless ripple highlights.
 */
function makeWaterTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const base = [40, 165, 224];   // bright blue
  const hi = [150, 222, 248];    // light ripple highlight
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // Integer frequencies → tiles seamlessly under RepeatWrapping.
      let r = Math.sin(u * TAU * 3 + v * TAU * 2);
      r += 0.5 * Math.sin(u * TAU * 6 - v * TAU * 4 + 1.3);
      const t = THREE.MathUtils.smoothstep(r, 0.3, 1.2) * 0.7;
      const i = (y * size + x) * 4;
      data[i] = base[0] + (hi[0] - base[0]) * t;
      data[i + 1] = base[1] + (hi[1] - base[1]) * t;
      data[i + 2] = base[2] + (hi[2] - base[2]) * t;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural foam texture: white scalloped bands. U (across the strip width)
 * holds the bands; V (along the shore) wobbles them. Periodic on both axes so
 * scrolling never seams.
 */
function makeFoamTexture(wU = 64, hV = 128): THREE.DataTexture {
  const data = new Uint8Array(wU * hV * 4);
  for (let y = 0; y < hV; y++) {
    for (let x = 0; x < wU; x++) {
      const u = x / wU; // across the strip width (toward shore)
      const v = y / hV; // along the shore
      const c = (u * 2) % 1;             // two bands across, period 0.5
      const wob = 0.12 * Math.sin(v * TAU * 5);
      const band = 1 - THREE.MathUtils.smoothstep(Math.abs(c - 0.5 - wob), 0.0, 0.16);
      const i = (y * wU + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = band * 255;
    }
  }
  const tex = new THREE.DataTexture(data, wU, hV);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * A connected 2×3 stylized ocean: one PlaneGeometry(2,3) for the water and one
 * thin foam strip along the +X (long-side) shore. Two draw calls total. All
 * motion is cheap texture-offset scrolling — no per-tile meshes/materials.
 */
export function OceanBlock() {
  const waterTex = useMemo(() => makeWaterTexture(), []);
  const foamTex = useMemo(() => makeFoamTexture(), []);
  const foamMat = useRef<THREE.MeshBasicMaterial>(null);

  useMemo(() => {
    waterTex.repeat.set(3, 4); // ripple density across the 2×3 area
    foamTex.repeat.set(1, 3);  // wobble repeats along the 3-deep shore
  }, [waterTex, foamTex]);

  useFrame((state, dt) => {
    // Water scrolls slowly diagonally.
    waterTex.offset.x += dt * 0.02;
    waterTex.offset.y += dt * 0.015;
    // Foam advances toward the shore (+X = the strip's U axis).
    foamTex.offset.x -= dt * 0.18;
    // Foam opacity gently pulses.
    if (foamMat.current) {
      foamMat.current.opacity = 0.55 + 0.25 * Math.sin(state.clock.elapsedTime * 2.0);
    }
  });

  return (
    <group>
      {/* 1) Ocean surface — single 2×3 plane, one shared material. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[2, 3]} />
        <meshBasicMaterial map={waterTex} />
      </mesh>

      {/* 2) Foam strip along the +X shore (the long side). */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.85, 0.032, 0]}>
        <planeGeometry args={[0.6, 3]} />
        <meshBasicMaterial
          ref={foamMat}
          map={foamTex}
          color="#ffffff"
          transparent
          opacity={0.7}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
