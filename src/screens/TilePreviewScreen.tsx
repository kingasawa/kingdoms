import { StyleSheet, Text, View } from 'react-native';
import { Canvas } from '@react-three/fiber/native';

import { TileFactory, TERRAIN_TILE_VARIANT_NAMES } from '@/components/tiles/TileFactory';

const GRID_COLUMNS = 6;
const TILE_SPACING = 1.42;

function formatLabel(label: string) {
  return label.replace(/([A-Z])/g, ' $1').trim();
}

function TilePreviewScene() {
  return (
    <>
      <color attach="background" args={['#121b22']} />
      <ambientLight intensity={0.72} />
      <directionalLight position={[4.5, 7.5, 5]} intensity={1.55} />
      <directionalLight position={[-3, 4, -4]} intensity={0.32} />

      <group position={[-3.55, 0, -1.08]}>
        {TERRAIN_TILE_VARIANT_NAMES.map((variant, index) => {
          const column = index % GRID_COLUMNS;
          const row = Math.floor(index / GRID_COLUMNS);

          return (
            <TileFactory
              key={variant}
              variant={variant}
              position={[column * TILE_SPACING, 0, row * TILE_SPACING]}
              seed={index * 928371 + 17}
            />
          );
        })}
      </group>
    </>
  );
}

export function TilePreviewScreen() {
  return (
    <View style={styles.container}>
      <Canvas
        orthographic
        camera={{
          position: [5.5, 6.5, 5.5],
          zoom: 62,
          near: 0.1,
          far: 1000,
        }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0, 0);
          camera.updateProjectionMatrix();
        }}
        style={styles.canvas}
      >
        <TilePreviewScene />
      </Canvas>

      <View pointerEvents="none" style={styles.labelGrid}>
        {TERRAIN_TILE_VARIANT_NAMES.map((variant) => (
          <View key={variant} style={styles.labelCell}>
            <Text style={styles.label}>{formatLabel(variant)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121b22',
  },
  canvas: {
    flex: 1,
  },
  labelGrid: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 22,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  labelCell: {
    alignItems: 'center',
    marginBottom: 8,
    width: `${100 / GRID_COLUMNS}%`,
  },
  label: {
    color: '#dce7d2',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
    textShadowColor: '#05080a',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
