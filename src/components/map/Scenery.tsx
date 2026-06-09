import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { isPlayable, TOTAL_HALF } from '@/game/map-config';
import { setVertexColor } from './geometry-utils';

interface Instance {
  x: number;
  z: number;
  rotY: number;
  scale: number;
  scaleY: number;
}

/** Scatters `count` props across the border ring (outside the playable area). */
function scatterBorder(
  count: number,
  scaleMin: number,
  scaleMax: number,
  scaleYJitter: number,
  innerRadius = 0, // 0 = whole border; >0 = only the outer band (for hills)
): Instance[] {
  const out: Instance[] = [];
  let tries = 0;
  const limit = TOTAL_HALF - 0.2;
  while (out.length < count && tries < count * 6) {
    tries++;
    const x = (Math.random() - 0.5) * 2 * limit;
    const z = (Math.random() - 0.5) * 2 * limit;
    if (isPlayable(x, z)) continue; // never place on buildable land
    if (innerRadius > 0 && Math.max(Math.abs(x), Math.abs(z)) < innerRadius) continue;
    const scale = scaleMin + Math.random() * (scaleMax - scaleMin);
    out.push({
      x, z,
      rotY: Math.random() * Math.PI * 2,
      scale,
      scaleY: 1 + (Math.random() - 0.5) * scaleYJitter,
    });
  }
  return out;
}

function makeRockGeometry(): THREE.BufferGeometry {
  return setVertexColor(new THREE.IcosahedronGeometry(0.3, 0), '#9b948a');
}

/** Low-poly hill mound: a squashed icosphere. */
function makeHillGeometry(): THREE.BufferGeometry {
  return setVertexColor(new THREE.IcosahedronGeometry(1, 1), '#4f8a3c');
}

function InstancedScatter({
  geometry,
  material,
  instances,
  castShadow = true,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  instances: Instance[];
  castShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    instances.forEach((inst, i) => {
      e.set(0, inst.rotY, 0);
      q.setFromEuler(e);
      pos.set(inst.x, 0, inst.z);
      scl.set(inst.scale, inst.scale * inst.scaleY, inst.scale);
      m.compose(pos, q, scl);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [instances]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, instances.length]}
      castShadow={castShadow}
      receiveShadow
      frustumCulled={false}
    />
  );
}

/**
 * Instanced border scenery — rocks and hills filling the ring around the
 * playable area. Each prop type is a single InstancedMesh (one draw call each).
 */
export function Scenery() {
  const rockGeo = useMemo(makeRockGeometry, []);
  const hillGeo = useMemo(makeHillGeometry, []);

  const rockMat = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }),
    [],
  );
  const hillMat = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }),
    [],
  );

  // Hills sit lowest/biggest in the outer band; rocks scattered over the ring.
  const hills = useMemo(() => scatterBorder(80, 1.6, 3.4, 0.5, TOTAL_HALF - 7), []);
  const rocks = useMemo(() => scatterBorder(700, 0.5, 1.2, 0.5), []);

  return (
    <group>
      <InstancedScatter geometry={hillGeo} material={hillMat} instances={hills} />
      <InstancedScatter geometry={rockGeo} material={rockMat} instances={rocks} />
    </group>
  );
}
