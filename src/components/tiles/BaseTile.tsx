import { ReactNode } from 'react';

export const TILE_SIZE = 1;
export const BASE_SIZE = 1;
export const BASE_HEIGHT = 0.22;
export const SURFACE_SIZE = 1.04;
export const SURFACE_HEIGHT = 0.04;
export const SURFACE_Y = 0.13;
export const DECORATION_Y = SURFACE_Y + SURFACE_HEIGHT / 2 + 0.006;

type BaseTileProps = {
  position?: [number, number, number];
  surfaceColor?: string;
  baseColor?: string;
  edgeColor?: string;
  surfaceType?: 'grass' | 'dirt';
  renderBase?: boolean;
  children?: ReactNode;
};

export function BaseTile({
  position = [0, 0, 0],
  surfaceColor = '#76bf43',
  baseColor = '#8a5a31',
  edgeColor = '#5d3a1f',
  surfaceType = 'grass',
  renderBase = true,
  children,
}: BaseTileProps) {
  return (
    <group position={position}>
      {renderBase && (
        <>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[BASE_SIZE, BASE_HEIGHT, BASE_SIZE]} />
            <meshStandardMaterial color={baseColor} roughness={0.95} flatShading />
          </mesh>

          <mesh position={[0, 0.005, BASE_SIZE / 2 + 0.006]}>
            <boxGeometry args={[BASE_SIZE, BASE_HEIGHT * 0.92, 0.018]} />
            <meshStandardMaterial color="#6c4324" roughness={1} flatShading />
          </mesh>
          <mesh position={[BASE_SIZE / 2 + 0.006, 0.005, 0]}>
            <boxGeometry args={[0.018, BASE_HEIGHT * 0.92, BASE_SIZE]} />
            <meshStandardMaterial color="#58351d" roughness={1} flatShading />
          </mesh>
          <mesh position={[0, 0.005, -BASE_SIZE / 2 - 0.006]}>
            <boxGeometry args={[BASE_SIZE, BASE_HEIGHT * 0.92, 0.018]} />
            <meshStandardMaterial color="#7b4d2a" roughness={1} flatShading />
          </mesh>
          <mesh position={[-BASE_SIZE / 2 - 0.006, 0.005, 0]}>
            <boxGeometry args={[0.018, BASE_HEIGHT * 0.92, BASE_SIZE]} />
            <meshStandardMaterial color="#4d2f1a" roughness={1} flatShading />
          </mesh>

          <mesh position={[0, -BASE_HEIGHT / 2 - 0.018, 0]}>
            <boxGeometry args={[BASE_SIZE * 0.94, 0.045, BASE_SIZE * 0.94]} />
            <meshStandardMaterial color={edgeColor} roughness={1} flatShading />
          </mesh>

          <mesh position={[0, SURFACE_Y, 0]}>
            <boxGeometry args={[SURFACE_SIZE, SURFACE_HEIGHT, SURFACE_SIZE]} />
            <meshStandardMaterial color={surfaceColor} roughness={0.9} flatShading />
          </mesh>

          <mesh position={[0, BASE_HEIGHT / 2 + 0.008, 0]}>
            <boxGeometry args={[SURFACE_SIZE * 0.98, 0.024, SURFACE_SIZE * 0.98]} />
            <meshStandardMaterial color={edgeColor} roughness={0.95} flatShading />
          </mesh>

          {surfaceType === 'grass' && <GrassEdgeVariation color={surfaceColor} />}
        </>
      )}

      {children}
    </group>
  );
}

function GrassEdgeVariation({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[-0.28, SURFACE_Y + 0.024, 0.505]}>
        <boxGeometry args={[0.2, 0.026, 0.035]} />
        <meshStandardMaterial color={color} roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0.06, SURFACE_Y + 0.014, 0.506]}>
        <boxGeometry args={[0.24, 0.018, 0.032]} />
        <meshStandardMaterial color="#5fa83d" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0.34, SURFACE_Y + 0.03, -0.505]}>
        <boxGeometry args={[0.22, 0.032, 0.034]} />
        <meshStandardMaterial color="#83cf4f" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0.505, SURFACE_Y + 0.018, -0.16]}>
        <boxGeometry args={[0.034, 0.02, 0.26]} />
        <meshStandardMaterial color="#68b642" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[-0.505, SURFACE_Y + 0.026, 0.22]}>
        <boxGeometry args={[0.034, 0.028, 0.22]} />
        <meshStandardMaterial color="#8bd35b" roughness={0.95} flatShading />
      </mesh>
    </group>
  );
}
