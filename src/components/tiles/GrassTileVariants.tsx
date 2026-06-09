import { GrassTile } from './GrassTile';

type VariantProps = Omit<
  React.ComponentProps<typeof GrassTile>,
  'grassClusters' | 'stoneCount'
>;

/**
 * Preset GrassTile variants with different grass / pebble densities.
 * Each just feeds different density props into the same GrassTile, so they all
 * share the exact same look & performance characteristics.
 *
 * Density presets (grass tufts / pebbles):
 *   Bare   →  4 / 0     mostly dirt, no rocks
 *   Sparse →  7 / 2
 *   Plain  → 12 / 4     (the default GrassTile)
 *   Lush   → 22 / 1     dense grass, almost no rocks
 *   Rocky  → 10 / 8     medium grass, lots of pebbles
 */

export function GrassTileBare(props: VariantProps) {
  return <GrassTile grassClusters={4} stoneCount={0} {...props} />;
}

export function GrassTileSparse(props: VariantProps) {
  return <GrassTile grassClusters={7} stoneCount={2} {...props} />;
}

export function GrassTilePlain(props: VariantProps) {
  return <GrassTile grassClusters={12} stoneCount={4} {...props} />;
}

export function GrassTileLush(props: VariantProps) {
  return <GrassTile grassClusters={22} stoneCount={1} {...props} />;
}

export function GrassTileRocky(props: VariantProps) {
  return <GrassTile grassClusters={10} stoneCount={8} {...props} />;
}
