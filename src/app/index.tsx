import '@/setup/three-compat'; // must import before @react-three/fiber

import { Canvas } from '@react-three/fiber/native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useRef } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import * as THREE from 'three';

import { CityCamera, ZOOM_MAX, ZOOM_MIN } from '@/components/camera/CityCamera';
import { GrassMap } from '@/components/tiles/GrassMap';

const MAP_COLS = 10;
const MAP_ROWS = 20;
const TILE = 1;

const BOUND_X = (MAP_COLS * TILE) / 2; // pan limit (target stays over the map)
const BOUND_Z = (MAP_ROWS * TILE) / 2;

const PAN_SPEED = 0.0016; // world units / screen px, scaled by zoom distance
const ROT_SPEED = 0.005;  // radians / screen px (desktop Shift+drag fallback)

const TWO_PI = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrap = (a: number) => ((a % TWO_PI) + TWO_PI) % TWO_PI;

export default function GameScreen() {
  const target = useRef(new THREE.Vector3(0, 0, 0));
  const yaw = useRef(Math.PI / 4); // start at a pleasant iso angle
  const distance = useRef(24);

  // Active-gesture baseline (re-seeded whenever the touch count changes).
  const g = useRef({ n: 0, x: 0, y: 0, dist: 0, ang: 0 });
  const shift = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    return () => {
      if (Platform.OS !== 'web') ScreenOrientation.unlockAsync();
    };
  }, []);

  // Web fallbacks for desktop testing: wheel = zoom, Shift+drag = rotate.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance.current = clamp(distance.current + e.deltaY * 0.02, ZOOM_MIN, ZOOM_MAX);
    };
    const onKey = (e: KeyboardEvent) => { shift.current = e.shiftKey; };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, []);

  function panBy(dx: number, dy: number) {
    // Grab-style panning: the map follows the cursor/finger.
    // Drag left → map moves left; drag right → map moves right.
    // NOTE: the horizontal axis must be negated to match the (already correct)
    // vertical axis — without this, left/right is inverted.
    // See docs/camera-controls.md before touching these signs.
    dx = -dx;
    const k = PAN_SPEED * distance.current;
    const sy = Math.sin(yaw.current);
    const cy = Math.cos(yaw.current);
    // Ground-plane basis rotated by yaw, so panning is screen-aligned.
    const t = target.current;
    t.x += (cy * dx - sy * dy) * k;
    t.z += (-sy * dx - cy * dy) * k;
    t.x = clamp(t.x, -BOUND_X, BOUND_X);
    t.z = clamp(t.z, -BOUND_Z, BOUND_Z);
  }

  function seedTwoFinger(touches: { pageX: number; pageY: number }[]) {
    const a = touches[0];
    const b = touches[1];
    g.current.dist = Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY);
    g.current.ang = Math.atan2(b.pageY - a.pageY, b.pageX - a.pageX);
  }

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e, gs) => {
        const st = g.current;
        st.n = gs.numberActiveTouches;
        st.x = gs.x0;
        st.y = gs.y0;
        const touches = e.nativeEvent.touches;
        if (touches && touches.length >= 2) seedTwoFinger(touches);
      },
      onPanResponderMove: (e, gs) => {
        const st = g.current;
        const n = gs.numberActiveTouches;

        // Touch count changed → re-baseline this frame, apply nothing.
        if (n !== st.n) {
          st.n = n;
          st.x = gs.moveX;
          st.y = gs.moveY;
          const touches = e.nativeEvent.touches;
          if (touches && touches.length >= 2) seedTwoFinger(touches);
          return;
        }

        if (n >= 2) {
          const touches = e.nativeEvent.touches;
          if (!touches || touches.length < 2) return;
          const a = touches[0];
          const b = touches[1];
          const dist = Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY);
          const ang = Math.atan2(b.pageY - a.pageY, b.pageX - a.pageX);

          // Pinch → zoom (spread fingers = zoom in).
          if (st.dist > 0) {
            distance.current = clamp(distance.current * (st.dist / dist), ZOOM_MIN, ZOOM_MAX);
          }
          // Twist → yaw (horizontal rotation only).
          let dA = ang - st.ang;
          if (dA > Math.PI) dA -= TWO_PI;
          if (dA < -Math.PI) dA += TWO_PI;
          yaw.current = wrap(yaw.current + dA);

          st.dist = dist;
          st.ang = ang;
        } else {
          const dx = gs.moveX - st.x;
          const dy = gs.moveY - st.y;
          st.x = gs.moveX;
          st.y = gs.moveY;
          if (shift.current) {
            yaw.current = wrap(yaw.current - dx * ROT_SPEED); // desktop rotate
          } else {
            panBy(dx, dy);
          }
        }
      },
      onPanResponderRelease: () => { g.current.n = 0; },
      onPanResponderTerminate: () => { g.current.n = 0; },
    }),
  ).current;

  return (
    <View style={styles.container} {...responder.panHandlers}>
      <Canvas shadows={{ type: THREE.PCFShadowMap }} camera={{ fov: 45, near: 0.1, far: 200 }}>
        <ambientLight intensity={0.45} />
        <directionalLight position={[8, 14, 6]} intensity={1.15} castShadow />
        <GrassMap cols={MAP_COLS} rows={MAP_ROWS} />
        <CityCamera target={target} yaw={yaw} distance={distance} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
});
