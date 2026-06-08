export type TileVariant =
  | 'GrassFlat'
  | 'GrassLight'
  | 'GrassDark'
  | 'GrassFlower'
  | 'GrassRocky'
  | 'GrassBush'
  | 'DirtFlat'
  | 'DirtCracked'
  | 'DirtRocky'
  | 'Farmland'
  | 'DrySoil'
  | 'Mud'
  | 'Road'
  | 'Water';

export type TileVariantProps = {
  position?: [number, number, number];
  renderBase?: boolean;
  seed?: number;
};
