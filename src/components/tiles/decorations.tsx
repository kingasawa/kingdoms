import { DECORATION_Y } from '@/components/tiles/BaseTile';
import type { TileVariant } from '@/components/tiles/types';

type SeededDecorationsProps = {
  seed?: number;
  variant: TileVariant;
};

const FLOWER_COLORS = ['#ff6f9f', '#ffd166', '#8bd3ff', '#f5a6ff', '#fff176'];

export function LowPolyRock({
  position,
  rotation = [0.4, 0.7, 0.2],
  scale = 1,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh scale={[0.075 * scale, 0.045 * scale, 0.055 * scale]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#8f8b80" roughness={1} flatShading />
      </mesh>
      <mesh
        position={[0.035 * scale, 0.006 * scale, -0.015 * scale]}
        scale={[0.045 * scale, 0.032 * scale, 0.06 * scale]}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#78756d" roughness={1} flatShading />
      </mesh>
    </group>
  );
}

export function GrassDot({
  position,
  rotation = 0,
  scale = 1,
  color = '#7bd553',
}: {
  position: [number, number, number];
  rotation?: number;
  scale?: number;
  color?: string;
}) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]} scale={[scale, 1, scale]}>
      <cylinderGeometry args={[0.028, 0.028, 0.008, 6]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  );
}

export function GrassBladePatch({
  position,
  rotation = 0,
  scale = 1,
}: {
  position: [number, number, number];
  rotation?: number;
  scale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {/* tall center blade */}
      <mesh position={[0, 0.06, 0]} rotation={[0.06, 0.3, 0]}>
        <coneGeometry args={[0.014, 0.13, 3]} />
        <meshStandardMaterial color="#7bd553" roughness={0.9} flatShading />
      </mesh>
      {/* left lean */}
      <mesh position={[-0.038, 0.048, 0.01]} rotation={[0.05, 0.8, -0.22]}>
        <coneGeometry args={[0.012, 0.11, 3]} />
        <meshStandardMaterial color="#6ac842" roughness={0.9} flatShading />
      </mesh>
      {/* right lean */}
      <mesh position={[0.036, 0.05, -0.012]} rotation={[-0.07, -0.5, 0.2]}>
        <coneGeometry args={[0.013, 0.115, 3]} />
        <meshStandardMaterial color="#8ed65a" roughness={0.9} flatShading />
      </mesh>
      {/* short front blade */}
      <mesh position={[0.012, 0.034, 0.03]} rotation={[0.18, 0.1, 0.05]}>
        <coneGeometry args={[0.011, 0.08, 3]} />
        <meshStandardMaterial color="#5fa83d" roughness={0.9} flatShading />
      </mesh>
      {/* back accent */}
      <mesh position={[-0.015, 0.042, -0.028]} rotation={[-0.12, -0.2, -0.08]}>
        <coneGeometry args={[0.01, 0.095, 3]} />
        <meshStandardMaterial color="#72c44a" roughness={0.9} flatShading />
      </mesh>
    </group>
  );
}

export function DirtPebble({
  position,
  rotation = [0.2, 0.9, 0.1],
  scale = 1,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} scale={[0.035 * scale, 0.018 * scale, 0.028 * scale]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#7c7060" roughness={1} flatShading />
    </mesh>
  );
}

export function Flower({
  position,
  color = '#f15f8f',
  rotation = 0,
  scale = 1,
}: {
  position: [number, number, number];
  color?: string;
  rotation?: number;
  scale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.035, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.07, 5]} />
        <meshStandardMaterial color="#4f9b3d" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.082, 0]}>
        <sphereGeometry args={[0.035, 6, 4]} />
        <meshStandardMaterial color={color} roughness={0.85} flatShading />
      </mesh>
    </group>
  );
}

export function Bush({
  position,
  rotation = 0,
  scale = 1,
}: {
  position: [number, number, number];
  rotation?: number;
  scale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.055, 0]} scale={[0.12, 0.09, 0.12]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#4d9d42" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0.07, 0.045, -0.035]} scale={[0.08, 0.07, 0.08]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#62b64d" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[-0.055, 0.04, 0.045]} scale={[0.07, 0.055, 0.07]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3f8d38" roughness={0.95} flatShading />
      </mesh>
    </group>
  );
}

export function TinyTree({
  position,
  rotation = 0,
  scale = 1,
}: {
  position: [number, number, number];
  rotation?: number;
  scale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.12, 5]} />
        <meshStandardMaterial color="#6b4425" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <coneGeometry args={[0.13, 0.22, 6]} />
        <meshStandardMaterial color="#3f8d38" roughness={0.95} flatShading />
      </mesh>
    </group>
  );
}

export function Crack({
  position,
  rotation = 0,
  length = 0.28,
}: {
  position: [number, number, number];
  rotation?: number;
  length?: number;
}) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <boxGeometry args={[length, 0.01, 0.018]} />
      <meshStandardMaterial color="#3d2a1d" roughness={1} flatShading />
    </mesh>
  );
}

export function FarmRow({
  position,
  length = 0.8,
  rotation = 0,
}: {
  position: [number, number, number];
  length?: number;
  rotation?: number;
}) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <boxGeometry args={[0.07, 0.035, length]} />
      <meshStandardMaterial color="#87522d" roughness={0.95} flatShading />
    </mesh>
  );
}

export function randomFromSeed(seed: number, salt = 0) {
  const value = Math.sin((seed + salt * 101.37) * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

export function seededScale(seed: number, salt: number) {
  return 0.8 + randomFromSeed(seed, salt) * 0.4;
}

export function seededPosition(seed: number, salt: number, yOffset = 0): [number, number, number] {
  return [
    -0.34 + randomFromSeed(seed, salt) * 0.68,
    DECORATION_Y + yOffset,
    -0.34 + randomFromSeed(seed, salt + 1) * 0.68,
  ];
}

function seededRotation(seed: number, salt: number) {
  return randomFromSeed(seed, salt) * Math.PI * 2;
}

function rock(seed: number, salt: number, yOffset = 0.022) {
  const rotation = seededRotation(seed, salt + 2);

  return (
    <LowPolyRock
      key={`rock-${salt}`}
      position={seededPosition(seed, salt, yOffset)}
      rotation={[0.2 + randomFromSeed(seed, salt + 3), rotation, randomFromSeed(seed, salt + 4) * 0.35]}
      scale={seededScale(seed, salt + 5)}
    />
  );
}

function pebble(seed: number, salt: number) {
  return (
    <DirtPebble
      key={`pebble-${salt}`}
      position={seededPosition(seed, salt, 0.01)}
      rotation={[randomFromSeed(seed, salt + 2), seededRotation(seed, salt + 3), randomFromSeed(seed, salt + 4) * 0.4]}
      scale={seededScale(seed, salt + 5)}
    />
  );
}

function flower(seed: number, salt: number) {
  const colorIndex = Math.floor(randomFromSeed(seed, salt + 6) * FLOWER_COLORS.length);

  return (
    <Flower
      key={`flower-${salt}`}
      position={seededPosition(seed, salt)}
      color={FLOWER_COLORS[colorIndex]}
      rotation={seededRotation(seed, salt + 2)}
      scale={seededScale(seed, salt + 3)}
    />
  );
}

function grass(seed: number, salt: number) {
  return (
    <GrassBladePatch
      key={`grass-${salt}`}
      position={seededPosition(seed, salt)}
      rotation={seededRotation(seed, salt + 2)}
      scale={seededScale(seed, salt + 3)}
    />
  );
}

function crack(seed: number, salt: number) {
  return (
    <Crack
      key={`crack-${salt}`}
      position={seededPosition(seed, salt, 0.002)}
      rotation={seededRotation(seed, salt + 2)}
      length={0.16 + randomFromSeed(seed, salt + 3) * 0.22}
    />
  );
}

function farmRow(seed: number, salt: number, x: number) {
  return (
    <FarmRow
      key={`farm-row-${salt}`}
      position={[x, DECORATION_Y + 0.01, -0.03 + randomFromSeed(seed, salt) * 0.06]}
      length={0.68 + randomFromSeed(seed, salt + 1) * 0.18}
      rotation={(randomFromSeed(seed, salt + 2) - 0.5) * 0.12}
    />
  );
}

function mudPatch(seed: number, salt: number) {
  return (
    <mesh
      key={`mud-${salt}`}
      position={seededPosition(seed, salt, 0.004)}
      rotation={[0, seededRotation(seed, salt + 2), 0]}
      scale={[
        (0.1 + randomFromSeed(seed, salt + 3) * 0.11) * seededScale(seed, salt + 6),
        0.007,
        (0.06 + randomFromSeed(seed, salt + 4) * 0.07) * seededScale(seed, salt + 7),
      ]}
    >
      <sphereGeometry args={[1, 7, 4]} />
      <meshStandardMaterial color={randomFromSeed(seed, salt + 5) > 0.5 ? '#4f3828' : '#5b3f2c'} roughness={0.8} flatShading />
    </mesh>
  );
}

function roadStrip(seed: number) {
  return (
    <mesh position={[0, DECORATION_Y + 0.006, 0]} rotation={[0, seededRotation(seed, 41), 0]}>
      <boxGeometry args={[0.68 + randomFromSeed(seed, 42) * 0.16, 0.018, 0.08 + randomFromSeed(seed, 43) * 0.04]} />
      <meshStandardMaterial color="#a47a4e" roughness={0.95} flatShading />
    </mesh>
  );
}

export function SeededDecorations({ seed = 1, variant }: SeededDecorationsProps) {
  switch (variant) {
    case 'GrassFlat':
      return (
        <>
          {grass(seed, 10)}
          {randomFromSeed(seed, 21) > 0.42 && grass(seed, 14)}
          {randomFromSeed(seed, 22) > 0.60 && (
            <GrassDot
              position={seededPosition(seed, 18)}
              rotation={seededRotation(seed, 19)}
              scale={seededScale(seed, 20) * 1.4}
              color="#5fa83d"
            />
          )}
          {randomFromSeed(seed, 23) > 0.78 && (
            <GrassDot
              position={seededPosition(seed, 25)}
              rotation={seededRotation(seed, 26)}
              scale={seededScale(seed, 27) * 1.2}
              color="#7bd553"
            />
          )}
        </>
      );
    case 'GrassLight':
      return (
        <>
          {grass(seed, 20)}
          {grass(seed, 24)}
          {randomFromSeed(seed, 2) > 0.45 && grass(seed, 28)}
          {randomFromSeed(seed, 28) > 0.50 && flower(seed, 32)}
          {randomFromSeed(seed, 29) > 0.70 && (
            <GrassDot
              position={seededPosition(seed, 36)}
              rotation={seededRotation(seed, 37)}
              scale={seededScale(seed, 38) * 1.5}
              color="#98d958"
            />
          )}
        </>
      );
    case 'GrassDark':
      return (
        <>
          {grass(seed, 30)}
          {randomFromSeed(seed, 3) > 0.38 && grass(seed, 34)}
          {randomFromSeed(seed, 4) > 0.60 && rock(seed, 38, 0.018)}
          {randomFromSeed(seed, 31) > 0.65 && (
            <GrassDot
              position={seededPosition(seed, 42)}
              rotation={seededRotation(seed, 43)}
              scale={seededScale(seed, 44) * 1.3}
              color="#4f9b3e"
            />
          )}
        </>
      );
    case 'GrassFlower':
      return (
        <>
          {flower(seed, 40)}
          {randomFromSeed(seed, 5) > 0.28 && flower(seed, 44)}
          {randomFromSeed(seed, 6) > 0.50 && flower(seed, 46)}
          {grass(seed, 48)}
          {randomFromSeed(seed, 41) > 0.55 && grass(seed, 52)}
        </>
      );
    case 'GrassRocky':
      return (
        <>
          {rock(seed, 50)}
          {randomFromSeed(seed, 7) > 0.35 && rock(seed, 54, 0.02)}
          {randomFromSeed(seed, 8) > 0.50 && grass(seed, 58)}
          {randomFromSeed(seed, 51) > 0.68 && grass(seed, 62)}
        </>
      );
    case 'GrassBush': {
      const mode = randomFromSeed(seed, 9);

      return (
        <>
          {mode < 0.45 && <Bush position={seededPosition(seed, 60)} rotation={seededRotation(seed, 62)} scale={seededScale(seed, 63)} />}
          {mode >= 0.45 && mode < 0.75 && <TinyTree position={seededPosition(seed, 64)} rotation={seededRotation(seed, 66)} scale={seededScale(seed, 67)} />}
          {mode >= 0.75 && (
            <>
              <Bush position={seededPosition(seed, 68)} rotation={seededRotation(seed, 70)} scale={seededScale(seed, 71)} />
              <TinyTree position={seededPosition(seed, 72)} rotation={seededRotation(seed, 74)} scale={seededScale(seed, 75)} />
            </>
          )}
        </>
      );
    }
    case 'DirtFlat':
      return <>{randomFromSeed(seed, 10) > 0.65 && pebble(seed, 80)}</>;
    case 'DirtCracked':
      return (
        <>
          {crack(seed, 90)}
          {randomFromSeed(seed, 11) > 0.35 && crack(seed, 94)}
          {randomFromSeed(seed, 12) > 0.72 && pebble(seed, 98)}
        </>
      );
    case 'DirtRocky':
      return (
        <>
          {rock(seed, 100)}
          {randomFromSeed(seed, 13) > 0.45 && rock(seed, 104, 0.02)}
          {randomFromSeed(seed, 14) > 0.74 && pebble(seed, 108)}
        </>
      );
    case 'Farmland':
      return (
        <>
          {farmRow(seed, 110, -0.24)}
          {farmRow(seed, 114, 0)}
          {farmRow(seed, 118, 0.24)}
          {randomFromSeed(seed, 15) > 0.76 && pebble(seed, 122)}
        </>
      );
    case 'DrySoil':
      return (
        <>
          {crack(seed, 130)}
          {randomFromSeed(seed, 16) > 0.44 && crack(seed, 134)}
          {randomFromSeed(seed, 17) > 0.78 && pebble(seed, 138)}
        </>
      );
    case 'Mud':
      return (
        <>
          {mudPatch(seed, 140)}
          {randomFromSeed(seed, 18) > 0.42 && mudPatch(seed, 144)}
        </>
      );
    case 'Road':
      return (
        <>
          {roadStrip(seed)}
          {randomFromSeed(seed, 19) > 0.62 && pebble(seed, 150)}
          {randomFromSeed(seed, 20) > 0.72 && crack(seed, 154)}
        </>
      );
    default:
      return null;
  }
}
