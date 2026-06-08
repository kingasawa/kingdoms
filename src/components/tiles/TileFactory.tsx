import { DirtCracked } from '@/components/tiles/variants/DirtCracked';
import { DirtFlat } from '@/components/tiles/variants/DirtFlat';
import { DirtRocky } from '@/components/tiles/variants/DirtRocky';
import { DrySoil } from '@/components/tiles/variants/DrySoil';
import { Farmland } from '@/components/tiles/variants/Farmland';
import { GrassBush } from '@/components/tiles/variants/GrassBush';
import { GrassDark } from '@/components/tiles/variants/GrassDark';
import { GrassFlat } from '@/components/tiles/variants/GrassFlat';
import { GrassFlower } from '@/components/tiles/variants/GrassFlower';
import { GrassLight } from '@/components/tiles/variants/GrassLight';
import { GrassRocky } from '@/components/tiles/variants/GrassRocky';
import { Mud } from '@/components/tiles/variants/Mud';
import { Road } from '@/components/tiles/variants/Road';
import { Water } from '@/components/tiles/variants/Water';
import type { TileVariant, TileVariantProps } from '@/components/tiles/types';

type TileFactoryProps = TileVariantProps & {
  variant: TileVariant;
};

const TILE_VARIANTS = {
  GrassFlat,
  GrassLight,
  GrassDark,
  GrassFlower,
  GrassRocky,
  GrassBush,
  DirtFlat,
  DirtCracked,
  DirtRocky,
  Farmland,
  DrySoil,
  Mud,
  Road,
  Water,
};

export const TILE_VARIANT_NAMES = Object.keys(TILE_VARIANTS) as TileVariant[];
export const TERRAIN_TILE_VARIANT_NAMES = TILE_VARIANT_NAMES.filter(
  (variant) => variant !== 'Road' && variant !== 'Water'
);

export function TileFactory({ variant, position, renderBase, seed }: TileFactoryProps) {
  const TileComponent = TILE_VARIANTS[variant];

  return <TileComponent position={position} renderBase={renderBase} seed={seed} />;
}
