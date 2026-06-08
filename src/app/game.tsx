import { Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Canvas } from '@react-three/fiber/native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Vector3 } from 'three';

import { TileMapRenderer } from '@/components/tiles/TileMapRenderer';
import { firstMap, getMapTile, type GameMap, type MapTile } from '@/game/map-data';

type CameraState = {
  targetX: number;
  targetZ: number;
};

type ViewportSize = {
  width: number;
  height: number;
};

const INITIAL_CAMERA: CameraState = {
  targetX: 0,
  targetZ: 0,
};

const CAMERA_ZOOM = 32;

const CAMERA_OFFSET = {
  x: 14,
  y: 16,
  z: 14,
};

const MAX_TARGET_OFFSET = 10;
const SCREEN_RIGHT_X = 0.707;
const SCREEN_RIGHT_Z = -0.707;
const SCREEN_DOWN_X = -0.707;
const SCREEN_DOWN_Z = -0.707;
const TAP_MOVEMENT_THRESHOLD = 8;
const SYSTEM_GESTURE_EDGE_INSET = 36;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function isSystemGestureArea(locationX: number, locationY: number, viewport: ViewportSize) {
  if (viewport.width <= 0 || viewport.height <= 0) {
    return true;
  }

  return (
    locationX < SYSTEM_GESTURE_EDGE_INSET ||
    locationX > viewport.width - SYSTEM_GESTURE_EDGE_INSET ||
    locationY < SYSTEM_GESTURE_EDGE_INSET ||
    locationY > viewport.height - SYSTEM_GESTURE_EDGE_INSET
  );
}

function getTileFromScreenPoint(
  locationX: number,
  locationY: number,
  viewport: ViewportSize,
  cameraState: CameraState,
  map: GameMap
) {
  if (viewport.width <= 0 || viewport.height <= 0) {
    return null;
  }

  const target = new Vector3(0, 0, 0);
  const forward = new Vector3(-CAMERA_OFFSET.x, -CAMERA_OFFSET.y, -CAMERA_OFFSET.z).normalize();
  const right = new Vector3(SCREEN_RIGHT_X, 0, SCREEN_RIGHT_Z).normalize();
  const up = new Vector3().crossVectors(right, forward).normalize();
  const screenX = locationX - viewport.width / 2;
  const screenY = locationY - viewport.height / 2;
  const pointOnCameraPlane = target
    .clone()
    .add(right.multiplyScalar(screenX / CAMERA_ZOOM))
    .add(up.multiplyScalar(-screenY / CAMERA_ZOOM));
  const distanceToGround = -pointOnCameraPlane.y / forward.y;
  const hitPoint = pointOnCameraPlane.add(forward.multiplyScalar(distanceToGround));
  const tileX = Math.round(hitPoint.x + cameraState.targetX + (map.width - 1) / 2);
  const tileZ = Math.round(hitPoint.z + cameraState.targetZ + (map.height - 1) / 2);

  if (tileX < 0 || tileX >= map.width || tileZ < 0 || tileZ >= map.height) {
    return null;
  }

  return getMapTile(map, tileX, tileZ);
}

function lockOrientation(orientation: ScreenOrientation.OrientationLock) {
  ScreenOrientation.lockAsync(orientation).catch(() => {
    // Orientation locking can be unavailable in limited web/runtime contexts.
  });
}

function Scene({
  cameraState,
  selectedTileId,
}: {
  cameraState: CameraState;
  selectedTileId?: string;
}) {
  return (
    <>
      <color attach="background" args={['#081016']} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[8, 14, 6]} intensity={1.8} />
      <group position={[-cameraState.targetX, 0, -cameraState.targetZ]}>
        <Suspense fallback={null}>
          <TileMapRenderer map={firstMap.tiles} selectedTileId={selectedTileId} />
        </Suspense>
      </group>
    </>
  );
}

function GameCanvas({
  cameraState,
  selectedTileId,
}: {
  cameraState: CameraState;
  selectedTileId?: string;
}) {
  return (
    <Canvas
      orthographic
      camera={{
        position: [CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z],
        zoom: CAMERA_ZOOM,
        near: 0.1,
        far: 1000,
      }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
      }}
      style={styles.canvas}
    >
      <Scene cameraState={cameraState} selectedTileId={selectedTileId} />
    </Canvas>
  );
}

function TileInfoPanel({ tile }: { tile: MapTile }) {
  const tileTitle = tile.type
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  return (
    <View style={styles.infoPanel}>
      <Text style={styles.panelEyebrow}>Selected Tile</Text>
      <Text style={styles.panelTitle}>{tileTitle}</Text>
      <View style={styles.panelRow}>
        <Text style={styles.panelLabel}>Coordinate</Text>
        <Text style={styles.panelValue}>
          X {tile.x}, Z {tile.z}
        </Text>
      </View>
      <View style={styles.panelRow}>
        <Text style={styles.panelLabel}>Type</Text>
        <Text style={styles.panelValue}>{tile.type}</Text>
      </View>
      <Pressable style={({ pressed }) => [styles.buildButton, pressed && styles.pressed]}>
        <Text style={styles.buildButtonText}>Build</Text>
      </Pressable>
    </View>
  );
}

export default function GameScreen() {
  const [cameraState, setCameraState] = useState(INITIAL_CAMERA);
  const [selectedTile, setSelectedTile] = useState<MapTile | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>({ width: 0, height: 0 });
  const cameraStateRef = useRef(INITIAL_CAMERA);
  const gestureStartRef = useRef({
    targetX: INITIAL_CAMERA.targetX,
    targetZ: INITIAL_CAMERA.targetZ,
    locationX: 0,
    locationY: 0,
  });

  const setBoundedCameraState = useCallback((nextState: CameraState) => {
    const boundedState = {
      targetX: clamp(nextState.targetX, -MAX_TARGET_OFFSET, MAX_TARGET_OFFSET),
      targetZ: clamp(nextState.targetZ, -MAX_TARGET_OFFSET, MAX_TARGET_OFFSET),
    };

    cameraStateRef.current = boundedState;
    setCameraState(boundedState);
  }, []);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setViewport({ width, height });
  }, []);

  const selectTileAt = useCallback(
    (locationX: number, locationY: number) => {
      const tile = getTileFromScreenPoint(locationX, locationY, viewport, cameraStateRef.current, firstMap);
      setSelectedTile(tile);
    },
    [viewport]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: (event) =>
          !isSystemGestureArea(event.nativeEvent.locationX, event.nativeEvent.locationY, viewport),
        onMoveShouldSetPanResponder: (event) =>
          !isSystemGestureArea(event.nativeEvent.locationX, event.nativeEvent.locationY, viewport),
        onPanResponderTerminationRequest: () => true,
        onShouldBlockNativeResponder: () => false,
        onPanResponderGrant: (event) => {
          gestureStartRef.current = {
            ...cameraStateRef.current,
            locationX: event.nativeEvent.locationX,
            locationY: event.nativeEvent.locationY,
          };
        },
        onPanResponderMove: (event, gestureState) => {
          const start = gestureStartRef.current;

          if (event.nativeEvent.touches.length >= 2) {
            return;
          }

          const worldDeltaX = gestureState.dx / CAMERA_ZOOM;
          const worldDeltaZ = gestureState.dy / CAMERA_ZOOM;

          setBoundedCameraState({
            targetX:
              start.targetX +
              -SCREEN_RIGHT_X * worldDeltaX +
              SCREEN_DOWN_X * worldDeltaZ,
            targetZ:
              start.targetZ +
              -SCREEN_RIGHT_Z * worldDeltaX +
              SCREEN_DOWN_Z * worldDeltaZ,
          });
        },
        onPanResponderRelease: (event, gestureState) => {
          const movedDistance = Math.hypot(gestureState.dx, gestureState.dy);

          if (
            event.nativeEvent.touches.length <= 1 &&
            movedDistance <= TAP_MOVEMENT_THRESHOLD
          ) {
            selectTileAt(event.nativeEvent.locationX, event.nativeEvent.locationY);
          }
        },
      }),
    [selectTileAt, setBoundedCameraState, viewport]
  );

  useFocusEffect(
    useCallback(() => {
      lockOrientation(ScreenOrientation.OrientationLock.LANDSCAPE);

      return () => {
        lockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      };
    }, [])
  );

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <View style={styles.gestureSurface} onLayout={handleLayout} {...panResponder.panHandlers}>
        <GameCanvas cameraState={cameraState} selectedTileId={selectedTile?.id} />
      </View>
      {selectedTile && <TileInfoPanel tile={selectedTile} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a12',
    overflow: 'hidden',
  },
  canvas: {
    flex: 1,
  },
  gestureSurface: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  infoPanel: {
    position: 'absolute',
    top: 18,
    right: 18,
    width: 220,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    backgroundColor: 'rgba(9, 18, 24, 0.86)',
    padding: 14,
  },
  panelEyebrow: {
    color: '#95b8a0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  panelTitle: {
    color: '#f4f1df',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 12,
  },
  panelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  panelLabel: {
    color: '#8aa0a4',
    fontSize: 12,
    fontWeight: '700',
  },
  panelValue: {
    color: '#f4f1df',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  buildButton: {
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#e6b84b',
    marginTop: 8,
    paddingVertical: 10,
  },
  buildButtonText: {
    color: '#2b210d',
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  pressed: {
    opacity: 0.72,
  },
});
