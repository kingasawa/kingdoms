import '@/setup/three-compat'; // must import before @react-three/fiber

import { Canvas, useThree } from '@react-three/fiber/native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as THREE from 'three';

import { CityCamera, ZOOM_MAX, ZOOM_MIN } from '@/components/camera/CityCamera';
import { Background } from '@/components/scenery/Background';
import { GoldMine } from '@/components/scenery/GoldMine';
import { PineForest } from '@/components/scenery/PineForest';
import { StoneMine } from '@/components/scenery/StoneMine';
import { GrassMap } from '@/components/tiles/GrassMap';
import { getOrCreateMapSeed } from '@/game/map-seed';

const MAP_COLS = 20;
const MAP_ROWS = 20;
const TILE = 1;

// Sky background colour for the scene.
const SKY_COLOR = '#aadcf0';

// Mine placements + reserved footprints (2×3 half = 1×1.5 + tree-jitter margin) so
// no pine trees spawn on top of a mine.
const STONE_POS: [number, number, number] = [-3, 0, 2];
const GOLD_POS: [number, number, number] = [3, 0, 3];
const nearMine = (p: readonly number[], x: number, z: number) =>
  Math.abs(x - p[0]) < 1.6 && Math.abs(z - p[2]) < 2.1;
const reserved = (x: number, z: number) =>
  nearMine(STONE_POS, x, z) || nearMine(GOLD_POS, x, z);

const BOUND_X = (MAP_COLS * TILE) / 2; // map half-extent
const BOUND_Z = (MAP_ROWS * TILE) / 2;

// Pan is bounded *dynamically* by zoom: the more you zoom out, the less you can
// pan, so the view stays close to the map. Kept gentle (0.3) so the bound never
// collapses to 0 — at ZOOM_MAX the target can still pan ~±4, so the camera never
// feels frozen. Larger K = tighter (but can lock up); smaller = looser.
const PAN_BOUND_K = 0.3;

const PAN_SPEED = 0.0016; // world units / screen px, scaled by zoom distance

// Rotation snaps to 4 fixed orientations (90° apart). Zoom button toggles 2 levels.
const ROT_STEP = Math.PI / 2;
const ZOOM_NEAR = 9;            // zoomed-in level for the toggle button
const ZOOM_FAR = ZOOM_MAX;     // default / "as before" level
const ANIM_MS = 320;           // button transition duration

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Captures r3f's `invalidate` so gesture/tween code outside the Canvas can
 *  request a render (needed for frameloop="demand"). */
function CanvasBridge({ invalidateRef }: { invalidateRef: MutableRefObject<(() => void) | null> }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidateRef.current = invalidate;
    return () => { invalidateRef.current = null; };
  }, [invalidate, invalidateRef]);
  return null;
}

export default function GameScreen() {
  const [mapSeed, setMapSeed] = useState<string | null>(null);
  const target = useRef(new THREE.Vector3(0, 0, 0));
  const yaw = useRef(Math.PI / 4); // start at a pleasant iso angle
  const distance = useRef(20); // start fully zoomed out (= ZOOM_MAX); player can only zoom in first

  // Active-gesture baseline (re-seeded whenever the touch count changes).
  // dx0/dy0 = last cumulative gesture translation (gs.dx/gs.dy) we consumed.
  const g = useRef({ n: 0, dx0: 0, dy0: 0, dist: 0, ang: 0 });

  // Button-driven camera state.
  const yawGoal = useRef(Math.PI / 4); // snapped target yaw (4 orientations)
  const rafYaw = useRef<number | null>(null);
  const rafDist = useRef<number | null>(null);
  const [zoomedIn, setZoomedIn] = useState(false);

  // frameloop="demand": call this to request a render after any camera change.
  const invalidateRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let alive = true;

    getOrCreateMapSeed()
      .then((seed) => {
        if (alive) setMapSeed(seed);
      })
      .catch((error) => {
        console.warn('Failed to load map seed, using session fallback.', error);
        if (alive) setMapSeed(`session-${Date.now()}`);
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    return () => {
      if (Platform.OS !== 'web') ScreenOrientation.unlockAsync();
    };
  }, []);

  // Web fallback for desktop testing: wheel = zoom.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance.current = clamp(distance.current + e.deltaY * 0.02, ZOOM_MIN, ZOOM_MAX);
      clampTarget(); // re-tighten pan bound after zooming out
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // Clamp the look-at target to a zoom-dependent box so you can only move within
  // the map, never drag the view out past its edges.
  function clampTarget() {
    const visible = distance.current * PAN_BOUND_K;
    const bx = Math.max(0, BOUND_X - visible);
    const bz = Math.max(0, BOUND_Z - visible);
    const t = target.current;
    t.x = clamp(t.x, -bx, bx);
    t.z = clamp(t.z, -bz, bz);
    invalidateRef.current?.(); // request a render (frameloop=demand)
  }

  // Smoothly animate a numeric ref toward a target (cancels any in-flight tween).
  function animateRef(
    ref: MutableRefObject<number>,
    to: number,
    rafRef: MutableRefObject<number | null>,
    onStep?: () => void,
  ) {
    const from = ref.current;
    const start = Date.now();
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / ANIM_MS);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // easeInOutQuad
      ref.current = from + (to - from) * e;
      onStep?.();
      invalidateRef.current?.(); // request a render (frameloop=demand)
      rafRef.current = p < 1 ? requestAnimationFrame(tick) : null;
    };
    tick();
  }

  // Rotate 90° to the next of the 4 fixed orientations.
  function rotateStep() {
    yawGoal.current += ROT_STEP;
    animateRef(yaw, yawGoal.current, rafYaw);
  }

  // Toggle between the near and far (default) zoom levels.
  function toggleZoom() {
    const goNear = !zoomedIn;
    setZoomedIn(goNear);
    animateRef(distance, goNear ? ZOOM_NEAR : ZOOM_FAR, rafDist, clampTarget);
  }

  // Cancel in-flight tweens on unmount.
  useEffect(
    () => () => {
      if (rafYaw.current != null) cancelAnimationFrame(rafYaw.current);
      if (rafDist.current != null) cancelAnimationFrame(rafDist.current);
    },
    [],
  );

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
    clampTarget();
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
        st.dx0 = gs.dx; // ~0 at grant; reliable cumulative translation
        st.dy0 = gs.dy;
        const touches = e.nativeEvent.touches;
        if (touches && touches.length >= 2) seedTwoFinger(touches);
      },
      onPanResponderMove: (e, gs) => {
        const st = g.current;
        const n = gs.numberActiveTouches;

        // Touch count changed → re-baseline this frame, apply nothing.
        if (n !== st.n) {
          st.n = n;
          st.dx0 = gs.dx;
          st.dy0 = gs.dy;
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

          // Pinch → zoom (spread fingers = zoom in). Rotation is button-only.
          if (st.dist > 0) {
            distance.current = clamp(distance.current * (st.dist / dist), ZOOM_MIN, ZOOM_MAX);
            clampTarget(); // re-tighten pan bound after zooming out
          }
          st.dist = dist;
        } else {
          // Incremental delta from cumulative gesture translation → no first-frame
          // jump and no lost movement; the map tracks the finger from the touch point.
          const ddx = gs.dx - st.dx0;
          const ddy = gs.dy - st.dy0;
          st.dx0 = gs.dx;
          st.dy0 = gs.dy;
          panBy(ddx, ddy);
        }
      },
      onPanResponderRelease: () => { g.current.n = 0; },
      onPanResponderTerminate: () => { g.current.n = 0; },
    }),
  ).current;

  if (!mapSeed) {
    return (
      <View style={[styles.container, styles.loading]}>
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container} {...responder.panHandlers}>
      <Canvas frameloop="demand" camera={{ fov: 28, near: 0.1, far: 300 }}>
        <CanvasBridge invalidateRef={invalidateRef} />
        {/* Sky background colour. */}
        <color attach="background" args={[SKY_COLOR]} />
        <ambientLight intensity={0.45} />
        <directionalLight position={[8, 14, 6]} intensity={1.15} />
        <Background seed={mapSeed} />
        <GrassMap cols={MAP_COLS} rows={MAP_ROWS} seed={mapSeed} />
        <PineForest patches={2} bound={6} exclude={reserved} seed={mapSeed} />
        <StoneMine position={STONE_POS} seed={mapSeed} />
        <GoldMine position={GOLD_POS} seed={mapSeed} />
        <CityCamera target={target} yaw={yaw} distance={distance} />
      </Canvas>

      {/* On-screen controls — taps don't reach the pan responder thanks to box-none. */}
      <View style={styles.controls} pointerEvents="box-none">
        <Pressable style={styles.btn} onPress={rotateStep} hitSlop={8}>
          <Text style={styles.btnIcon}>⟳</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={toggleZoom} hitSlop={8}>
          <Text style={styles.btnIcon}>{zoomedIn ? '−' : '+'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SKY_COLOR,
  },
  controls: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    flexDirection: 'column',
    gap: 14,
  },
  btn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(20,30,40,0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnIcon: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 28,
  },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#315063',
    fontSize: 16,
    fontWeight: '700',
  },
});
