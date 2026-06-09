import '@/setup/three-compat'; // must import before @react-three/fiber

import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useRef } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import * as THREE from 'three';

import { OceanBlock } from '@/components/tiles/OceanBlock';

const RADIUS = 4.5;
const SENSITIVITY = 0.008;

function CameraOrbit({
  azimuth,
  elevation,
}: {
  azimuth: React.MutableRefObject<number>;
  elevation: React.MutableRefObject<number>;
}) {
  const { camera } = useThree();
  useFrame(() => {
    const az = azimuth.current;
    const el = elevation.current;
    camera.position.set(
      RADIUS * Math.sin(az) * Math.cos(el),
      RADIUS * Math.sin(el),
      RADIUS * Math.cos(az) * Math.cos(el),
    );
    camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function OceanTileScreen() {
  const azimuth = useRef(Math.PI / 4);
  const elevation = useRef(Math.PI / 5);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (Platform.OS !== 'web') {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    return () => {
      if (Platform.OS !== 'web') ScreenOrientation.unlockAsync();
    };
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        lastPos.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      },
      onPanResponderMove: (e) => {
        const dx = e.nativeEvent.pageX - lastPos.current.x;
        const dy = e.nativeEvent.pageY - lastPos.current.y;
        lastPos.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        azimuth.current -= dx * SENSITIVITY;
        elevation.current = Math.max(
          0.05,
          Math.min(Math.PI / 2 - 0.05, elevation.current + dy * SENSITIVITY),
        );
      },
    }),
  ).current;

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <Canvas camera={{ fov: 50 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 8, 5]} intensity={1.0} />

        {/* Sand shore — sits at y=0; the ocean (y=0.03) covers x ∈ [-1, 1]. */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[8, 8]} />
          <meshStandardMaterial color="#E2D2A0" />
        </mesh>

        <OceanBlock />
        <CameraOrbit azimuth={azimuth} elevation={elevation} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#bfe3ff',
  },
});
