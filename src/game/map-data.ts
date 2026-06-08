export type TileType =
  | 'grass'
  | 'grass_light'
  | 'grass_dark'
  | 'grass_flower'
  | 'grass_rocky'
  | 'grass_bush'
  | 'dirt'
  | 'dirt_cracked'
  | 'dirt_rocky'
  | 'farmland'
  | 'dry_soil'
  | 'mud'
  | 'road'
  | 'water';

export type MapTile = {
  id: string;
  x: number;
  z: number;
  type: TileType;
};

export type GameMap = {
  width: number;
  height: number;
  tiles: MapTile[][];
};

// ── Bản đồ ký tự 20×20 ───────────────────────────────────────────────────────
// G = cỏ thường   R = cỏ đá (rocky)   B = cỏ bụi/rừng (bush)   W = nước
//
//   cột →  0         1
//  hàng ↓  0123456789012345678 9
//
// Cụm R (đá, góc trên-trái):  22 ô  ─ z=2-7, x=1-5
// Cụm B (rừng, góc trên-phải): 31 ô ─ z=0-4, x=9-17
// Cụm W (hồ, giữa-phải):       27 ô ─ z=9-14, x=10-16
const MAP_STRING = [
  'GGGGGGGGGGGGGBBBBGGG', // z=0   B:4  (x=13-16)
  'GGGGGGGGGGBBBBBBBBGG', // z=1   B:8  (x=10-17)
  'GRRGGGGGGBBBBBBBBGGG', // z=2   R:2(x=1-2)  B:8(x=9-16)
  'GRRRGGGGGGGBBBBBBBGG', // z=3   R:3(x=1-3)  B:7(x=11-17)
  'RRRRRGGGGGGGGBBBBGGG', // z=4   R:5(x=0-4)  B:4(x=13-16)
  'RRRRRGGGGGGGGGGGGGGG', // z=5   R:5(x=0-4)
  'GGRRRRGGGGGGGGGGGGGG', // z=6   R:4(x=2-5)
  'GGGRRRGGGGGGGGGGGGGG', // z=7   R:3(x=3-5)
  'GGGGGGGGGGGGGGGGGGGG', // z=8   (khoảng trống)
  'GGGGGGGGGGGGGGWWWGGG', // z=9   W:3  (x=14-16)
  'GGGGGGGGGGGWWWWWGGGG', // z=10  W:5  (x=11-15)
  'GGGGGGGGGGWWWWWWWGGG', // z=11  W:7  (x=10-16) ← rộng nhất
  'GGGGGGGGGGGWWWWWGGGG', // z=12  W:5  (x=11-15)
  'GGGGGGGGGGGGWWWWWGGG', // z=13  W:5  (x=12-16)
  'GGGGGGGGGGGGGWWGGGGG', // z=14  W:2  (x=13-14)
  'GGGGGGGGGGGGGGGGGGGG', // z=15
  'GGGGGGGGGGGGGGGGGGGG', // z=16
  'GGGGGGGGGGGGGGGGGGGG', // z=17
  'GGGGGGGGGGGGGGGGGGGG', // z=18
  'GGGGGGGGGGGGGGGGGGGG', // z=19
];

const CHAR_TO_TYPE: Record<string, TileType> = {
  G: 'grass',
  R: 'grass_rocky',
  B: 'grass_bush',
  W: 'water',
};

function parseMapString(rows: string[]): GameMap {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const tiles: MapTile[][] = rows.map((row, z) =>
    row.split('').map((ch, x) => ({
      id: `${x}-${z}`,
      x,
      z,
      type: CHAR_TO_TYPE[ch] ?? 'grass',
    }))
  );
  return { width, height, tiles };
}

export const firstMap: GameMap = parseMapString(MAP_STRING);

export const demoVillageMap = firstMap.tiles;

export function getMapTile(map: GameMap, x: number, z: number) {
  return map.tiles[z]?.[x] ?? null;
}
