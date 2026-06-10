import { useFrame } from '@react-three/fiber/native';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/* eslint-disable react-hooks/immutability -- Three.js textures/material uniforms are updated imperatively inside useFrame. */

const TAU = Math.PI * 2;

const WIDTH = 2;
const DEPTH = 3;
const BODY_HEIGHT = 0.34;
const BODY_CENTER_Y = -BODY_HEIGHT / 2;
const SURFACE_Y = 0.035;
const SURFACE_SEGMENTS_PER_UNIT = 18;

const DEEP_WATER = '#0B3D5A';
const MID_WATER = '#166B91';
const SURFACE_WATER = '#54C4E8';
const SURFACE_HIGHLIGHT = '#A7ECFF';

const RIPPLE_AMP = 0.045;
const RIPPLE_SPEED = 1.15;

const WAVE_GLSL = /* glsl */ `
vec3 oceanWave(vec2 p, float t) {
  float h = 0.0, dx = 0.0, dz = 0.0;
  vec2 dir; float f, a, s, ph, c;
  dir = normalize(vec2( 0.92,  0.38)); f = 5.2;  a = 0.48; s = 0.95; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  dir = normalize(vec2(-0.45,  0.89)); f = 7.8;  a = 0.34; s = 1.30; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  dir = normalize(vec2( 0.66, -0.75)); f = 11.4; a = 0.22; s = 0.72; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  dir = normalize(vec2( 0.14,  0.99)); f = 15.5; a = 0.12; s = 1.75; ph = dot(p, dir) * f + t * s; h += a * sin(ph); c = a * f * cos(ph); dx += c * dir.x; dz += c * dir.y;
  return vec3(h, dx, dz) * ${RIPPLE_AMP.toFixed(4)};
}
`;

/**
 * Procedural water texture (DataTexture so it works on native + web, no DOM).
 */
function makeWaterTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const base = new THREE.Color(SURFACE_WATER);
  const hi = new THREE.Color(SURFACE_HIGHLIGHT);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let ripple = Math.sin(u * TAU * 3 + v * TAU * 2);
      ripple += 0.5 * Math.sin(u * TAU * 7 - v * TAU * 4 + 1.3);
      ripple += 0.25 * Math.sin((u + v) * TAU * 10 + 0.7);
      const t = THREE.MathUtils.smoothstep(ripple, 0.25, 1.2) * 0.7;
      const color = base.clone().lerp(hi, t);
      const i = (y * size + x) * 4;
      data[i] = Math.round(color.r * 255);
      data[i + 1] = Math.round(color.g * 255);
      data[i + 2] = Math.round(color.b * 255);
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
 * Procedural foam texture: soft white scalloped bands along the shore.
 */
function makeFoamTexture(wU = 64, hV = 128): THREE.DataTexture {
  const data = new Uint8Array(wU * hV * 4);

  for (let y = 0; y < hV; y++) {
    for (let x = 0; x < wU; x++) {
      const u = x / wU;
      const v = y / hV;
      const c = (u * 2) % 1;
      const wobble = 0.12 * Math.sin(v * TAU * 5);
      const band = 1 - THREE.MathUtils.smoothstep(Math.abs(c - 0.5 - wobble), 0, 0.16);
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

function OceanSurface({ waterTex }: { waterTex: THREE.DataTexture }) {
  const uTime = useMemo(() => ({ value: 0 }), []);

  const geometry = useMemo(() => {
    const segX = WIDTH * SURFACE_SEGMENTS_PER_UNIT;
    const segZ = DEPTH * SURFACE_SEGMENTS_PER_UNIT;
    const geo = new THREE.PlaneGeometry(WIDTH, DEPTH, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: SURFACE_WATER,
      map: waterTex,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader =
        `uniform float uTime;\n${WAVE_GLSL}\n` +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
            vec3 wave = oceanWave(position.xz, uTime * ${RIPPLE_SPEED.toFixed(2)});
            objectNormal = normalize(vec3(-wave.y, 1.0, -wave.z));`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            transformed.y += wave.x;`,
          );
    };
    mat.customProgramCacheKey = () => 'ocean-cube-surface-v1';
    return mat;
  }, [uTime, waterTex]);

  useFrame((state) => {
    uTime.value = state.clock.elapsedTime;
  });

  return <mesh geometry={geometry} material={material} position={[0, SURFACE_Y, 0]} receiveShadow />;
}

export function OceanBlock() {
  const waterTex = useMemo(() => makeWaterTexture(), []);
  const foamTex = useMemo(() => makeFoamTexture(), []);
  const foamMat = useRef<THREE.MeshBasicMaterial>(null);

  useMemo(() => {
    waterTex.repeat.set(2.8, 4.2);
    foamTex.repeat.set(1, 3);
  }, [waterTex, foamTex]);

  useFrame((state, dt) => {
    waterTex.offset.x += dt * 0.018;
    waterTex.offset.y += dt * 0.014;
    foamTex.offset.x -= dt * 0.18;

    if (foamMat.current) {
      foamMat.current.opacity = 0.52 + 0.22 * Math.sin(state.clock.elapsedTime * 2.0);
    }
  });

  return (
    <group>
      {/* Cube-like water mass, with darker depth visible on the sides. */}
      <mesh castShadow receiveShadow position={[0, BODY_CENTER_Y, 0]}>
        <boxGeometry args={[WIDTH, BODY_HEIGHT, DEPTH]} />
        <meshStandardMaterial color={DEEP_WATER} roughness={0.28} metalness={0.04} />
      </mesh>

      <mesh receiveShadow position={[0, -0.055, 0]}>
        <boxGeometry args={[WIDTH * 0.98, 0.16, DEPTH * 0.98]} />
        <meshStandardMaterial color={MID_WATER} transparent opacity={0.72} roughness={0.18} metalness={0.05} />
      </mesh>

      <OceanSurface waterTex={waterTex} />

      {/* Foam strip along the +X shore. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.86, SURFACE_Y + 0.012, 0]}>
        <planeGeometry args={[0.55, DEPTH, 10, 48]} />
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
