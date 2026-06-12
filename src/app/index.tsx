import '@/setup/three-compat'; // must import before @react-three/fiber

import { Canvas, useThree } from '@react-three/fiber/native';
import { Image } from 'expo-image';
import * as ScreenOrientation from 'expo-screen-orientation';
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as THREE from 'three';

import { CityCamera, ZOOM_MAX, ZOOM_MIN } from '@/components/camera/CityCamera';
import { Background } from '@/components/scenery/Background';
import { GoldMine } from '@/components/scenery/GoldMine';
import { PineForest } from '@/components/scenery/PineForest';
import { StoneMine } from '@/components/scenery/StoneMine';
import { GrassMap } from '@/components/tiles/GrassMap';
import { getOrCreateMapSeed } from '@/game/map-seed';
import { makeRng } from '@/game/random';

const MAP_COLS = 20;
const MAP_ROWS = 20;
const TILE = 1;

const CONTROL_BAR_ASPECT = 2796 / 1290;
const CONTROL_ITEMS = [
  {
    key: 'base',
    label: 'Base',
    scale: 1.12,
    translateX: 0,
    translateY: -1,
    source: require('../../assets/images/controls/base_control.png'),
  },
  {
    key: 'army',
    label: 'Army',
    scale: 1.16,
    translateX: 0,
    translateY: -2,
    source: require('../../assets/images/controls/army_control.png'),
  },
  {
    key: 'defence',
    label: 'Defence',
    scale: 1.08,
    translateX: 0,
    translateY: 0,
    source: require('../../assets/images/controls/defense_control.png'),
  },
  {
    key: 'resource',
    label: 'Resource',
    scale: 1.12,
    translateX: 2,
    translateY: -2,
    source: require('../../assets/images/controls/resource_control.png'),
  },
  {
    key: 'tech',
    label: 'Tech',
    scale: 1,
    translateX: 0,
    translateY: -1,
    source: require('../../assets/images/controls/tech_control.png'),
  },
] as const;
const CONTROL_BAR_SOURCE = require('../../assets/images/controls/wooden_control_bar.png');

// Tạm ẩn thanh control xây dựng (Base/Army/Defence/Resource/Tech). Đặt true để bật lại.
const SHOW_BUILD_CONTROLS = false;

// Sky background colour for the scene.
const SKY_COLOR = '#aadcf0';

type ResourceLayout = {
  stone: [number, number, number];
  gold: [number, number, number];
};

const EDGE_POINT_DISTANCE = 7.4;
const EDGE_POINTS: [number, number][] = [
  [-EDGE_POINT_DISTANCE, -EDGE_POINT_DISTANCE],
  [0, -EDGE_POINT_DISTANCE],
  [EDGE_POINT_DISTANCE, -EDGE_POINT_DISTANCE],
  [-EDGE_POINT_DISTANCE, 0],
  [EDGE_POINT_DISTANCE, 0],
  [-EDGE_POINT_DISTANCE, EDGE_POINT_DISTANCE],
  [0, EDGE_POINT_DISTANCE],
  [EDGE_POINT_DISTANCE, EDGE_POINT_DISTANCE],
];

function buildResourceLayout(seed: string): ResourceLayout {
  const rng = makeRng(`${seed}:resource-edge-points:v1`);
  const points = EDGE_POINTS.map((point) => [...point] as [number, number]);

  for (let i = points.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [points[i], points[j]] = [points[j], points[i]];
  }

  const [stone, gold] = points;
  return {
    stone: [stone[0], 0, stone[1]],
    gold: [gold[0], 0, gold[1]],
  };
}

const nearMine = (p: readonly number[], x: number, z: number) =>
  Math.abs(x - p[0]) < 1.6 && Math.abs(z - p[2]) < 2.1;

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
  const { width, height } = useWindowDimensions();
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
  const resourceLayout = useMemo(
    () => (mapSeed ? buildResourceLayout(mapSeed) : null),
    [mapSeed],
  );
  const controlBarWidth = Math.min(width * 0.86, height * 1.85, 860) * 0.5;
  const controlBarHeight = controlBarWidth / CONTROL_BAR_ASPECT;
  const reserved = useCallback(
    (x: number, z: number) =>
      resourceLayout ? nearMine(resourceLayout.stone, x, z) || nearMine(resourceLayout.gold, x, z) : false,
    [resourceLayout],
  );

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

  if (!mapSeed || !resourceLayout) {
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
        <PineForest bound={7} exclude={reserved} seed={mapSeed} />
        <StoneMine position={resourceLayout.stone} seed={mapSeed} />
        <GoldMine position={resourceLayout.gold} seed={mapSeed} />
        <CityCamera target={target} yaw={yaw} distance={distance} />
      </Canvas>

      {/* Build control bar (Base/Army/Defence/Resource/Tech) — temporarily hidden. */}
      {SHOW_BUILD_CONTROLS && (
      <View
        style={[
          styles.bottomControls,
          {
            width: controlBarWidth,
            height: controlBarHeight,
          },
        ]}
        pointerEvents="box-none"
      >
        <Image source={CONTROL_BAR_SOURCE} style={StyleSheet.absoluteFill} contentFit="contain" />
        <View
          style={[
            styles.controlSlots,
            {
              bottom: controlBarHeight * 0.095 + 1,
              height: controlBarHeight * 0.36,
            },
          ]}
        >
          {CONTROL_ITEMS.map((item) => (
            <Pressable
              key={item.key}
              accessibilityLabel={`${item.label} control`}
              accessibilityRole="button"
              onPress={() => undefined}
              style={styles.controlSlot}
            >
              {({ pressed }) => (
                <Image
                  source={item.source}
                  style={[
                    styles.controlIcon,
                    pressed && styles.controlIconPressed,
                    {
                      transform: [
                        { translateX: item.translateX },
                        { translateY: item.translateY + (pressed ? 2 : 0) },
                        { scale: item.scale },
                      ],
                    },
                  ]}
                  contentFit="contain"
                />
              )}
            </Pressable>
          ))}
        </View>
      </View>
      )}

      {/* On-screen camera controls - taps don't reach the pan responder thanks to box-none. */}
      <View
        style={[styles.cameraControls, { bottom: controlBarHeight * 0.48 + 22 }]}
        pointerEvents="box-none"
      >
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
  bottomControls: {
    position: 'absolute',
    left: 18,
    bottom: 0,
    zIndex: 2,
  },
  controlSlots: {
    position: 'absolute',
    left: '8.8%',
    right: '8.8%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlIcon: {
    width: '92%',
    height: '112%',
  },
  controlIconPressed: {
    opacity: 0.9,
  },
  cameraControls: {
    position: 'absolute',
    right: 20,
    flexDirection: 'column',
    gap: 14,
    zIndex: 3,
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
