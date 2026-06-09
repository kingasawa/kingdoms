import { useFrame, useThree } from '@react-three/fiber/native';
import * as THREE from 'three';

// Fixed isometric framing — rotation is intentionally disabled.
export const YAW = THREE.MathUtils.degToRad(45);
export const PITCH = THREE.MathUtils.degToRad(35);

/** Unit vector from the look-at target toward the camera. */
export const VIEW_DIR = new THREE.Vector3(
  Math.cos(PITCH) * Math.sin(YAW),
  Math.sin(PITCH),
  Math.cos(PITCH) * Math.cos(YAW),
).normalize();

// Ground-plane basis used for panning (camera forward/right projected to XZ).
export const FORWARD = new THREE.Vector3(-VIEW_DIR.x, 0, -VIEW_DIR.z).normalize();
export const RIGHT = new THREE.Vector3(FORWARD.z, 0, -FORWARD.x).normalize();

export const ZOOM_MIN = 18;
export const ZOOM_MAX = 95;

export function IsoCamera({
  target,
  distance,
}: {
  target: React.MutableRefObject<THREE.Vector3>;
  distance: React.MutableRefObject<number>;
}) {
  const { camera } = useThree();

  useFrame(() => {
    camera.position
      .copy(target.current)
      .addScaledVector(VIEW_DIR, distance.current);
    camera.lookAt(target.current);
  });

  return null;
}
