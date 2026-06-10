import { useFrame, useThree } from '@react-three/fiber/native';
import * as THREE from 'three';

// Fixed isometric pitch — never changes (no vertical rotation / flip / roll).
// Township-style: shallow elevation (~30°) so building fronts read clearly and
// the world feels tilted rather than top-down.
export const PITCH = THREE.MathUtils.degToRad(30);

// Township uses a narrow FOV (near-orthographic), so the camera sits far back.
// ZOOM_MIN = 6: closest zoom; ZOOM_MAX = 20: furthest (also the load/default framing).
export const ZOOM_MIN = 6;
export const ZOOM_MAX = 20;

const tmpDir = new THREE.Vector3();

/**
 * Applies an isometric city-builder camera every frame from external refs:
 * - `target`   look-at point on the ground (panned)
 * - `yaw`      horizontal rotation around the target, radians (0..2π)
 * - `distance` zoom distance, clamped to [ZOOM_MIN, ZOOM_MAX]
 *
 * Pitch is locked and `up` is forced to +Y, so the camera can never tilt,
 * flip or roll — only orbit horizontally and zoom.
 */
export function CityCamera({
  target,
  yaw,
  distance,
}: {
  target: React.MutableRefObject<THREE.Vector3>;
  yaw: React.MutableRefObject<number>;
  distance: React.MutableRefObject<number>;
}) {
  const { camera } = useThree();

  useFrame(() => {
    const y = yaw.current;
    tmpDir.set(
      Math.cos(PITCH) * Math.sin(y),
      Math.sin(PITCH),
      Math.cos(PITCH) * Math.cos(y),
    );
    camera.position.copy(target.current).addScaledVector(tmpDir, distance.current);
    camera.up.set(0, 1, 0); // lock roll
    camera.lookAt(target.current);
  });

  return null;
}
