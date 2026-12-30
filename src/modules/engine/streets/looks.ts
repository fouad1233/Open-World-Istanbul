/** How paved ground looks. Pure numbers: the worker writes the number of a look into the vertices, the shader reads the row. */
import type { GroundId } from '@contracts';
import type { TextureId } from '@kit/index.ts';
import { hash2 } from '@core/math/index.ts';
import { GROUND } from '@kit/world/index.ts';

export interface Look {
  id: string;
  /** Average colour, sRGB. Stays close to the colour of its ground class, so nobody sees the change to the raster far away. */
  tint: string;
  texture: TextureId;
  metres: number;
  /** Second surface that shows in patches: worn asphalt, the same stone laid another way. */
  other: TextureId;
  otherMetres: number;
  /** 0..1 share of the second surface. */
  worn: number;
  roughness: number;
  bump: number;
  /** Strength of large light and dark patches. */
  patches: number;
  /** 1 = kerbstone: joints every 80 cm and painted stripes. */
  kerb: number;
}

const color = (id: GroundId): string => GROUND.find((g) => g.id === id)!.color;
const row = (id: string, tint: string, texture: TextureId, metres: number, extra: Partial<Look> = {}): Look => ({ id, tint, texture, metres, other: texture, otherMetres: metres, worn: 0, roughness: 0.92, bump: 0.8, patches: 0.5, kerb: 0, ...extra });

/** Repeats that divide 512 m keep the texture unbroken from tile to tile. */
export const LOOKS: readonly Look[] = [
  row('asphalt', '#5b5751', 'asphalt', 4, { other: 'asphalt-worn', otherMetres: 5.12, worn: 0.3, bump: 0.6, patches: 1 }),
  row('asphalt-lot', '#66625b', 'asphalt', 4, { other: 'asphalt-worn', otherMetres: 5.12, worn: 0.5, bump: 0.7, patches: 1 }),
  row('cobble', color('road-cobble'), 'cobble', 1.8, { roughness: 0.82, bump: 1.3, patches: 0.8 }),
  row('walk-interlock', '#a2978c', 'paving-interlock', 1.6, { patches: 0.8 }),
  row('walk-slab', '#a69f95', 'paving-slab', 3.2, { roughness: 0.88, patches: 0.8 }),
  row('walk-stone', '#9c9790', 'granite-slab', 2.4, { roughness: 0.78, bump: 0.6, patches: 0.7 }),
  row('island', color('island'), 'paving-interlock', 1.6, { patches: 0.9 }),
  row('island-green', '#7d8a5c', 'grass', 2, { roughness: 0.96, bump: 1, patches: 1.4 }),
  row('plaza', color('plaza'), 'granite-slab', 3, { roughness: 0.68, bump: 0.5, patches: 0.6 }),
  row('path', color('path'), 'paving-slab', 2.8, { patches: 0.8 }),
  row('steps', color('steps'), 'granite-slab', 2.4, { roughness: 0.75, bump: 0.5, patches: 0.6 }),
  row('tram', color('tram'), 'cobble', 1.5, { roughness: 0.75, bump: 0.9, patches: 0.7 }),
  row('concrete', color('apron'), 'concrete', 4, { roughness: 0.9, bump: 0.5, patches: 1 }),
  row('quay', color('quay'), 'granite-slab', 4, { roughness: 0.85, bump: 0.7, patches: 1 }),
  row('pier', color('pier'), 'wood-deck', 2, { roughness: 0.85, bump: 1, patches: 0.7 }),
  row('court', color('pitch-hard'), 'asphalt', 4, { bump: 0.3, patches: 0.4 }),
  row('rubber', color('playground'), 'terrazzo', 2, { roughness: 0.95, bump: 0.3, patches: 0.4 }),
  row('runway', color('runway'), 'asphalt', 4, { other: 'asphalt-worn', otherMetres: 5.12, worn: 0.2, patches: 0.7 }),
  row('pavers', '#928d85', 'paving-interlock', 1.6, { bump: 1.1, patches: 1 }),
  row('kerb', '#a5a29b', 'concrete', 2, { roughness: 0.86, bump: 0.6, patches: 0.8, kerb: 1 }),
  row('kerb-stone', '#8f8d89', 'granite-slab', 5.3, { roughness: 0.7, bump: 0.2, patches: 0.8, kerb: 1 }),
];

const INDEX = new Map(LOOKS.map((l, i) => [l.id, i]));
export const lookIndex = (id: string): number => INDEX.get(id)!;

/** Everything else (grass, sand, gravel...) is drawn better by the terrain, where it grows over the edges. */
const PLAIN: Partial<Record<GroundId, string>> = {
  road: 'asphalt', 'road-cobble': 'cobble', plaza: 'plaza', path: 'path', parking: 'asphalt-lot', steps: 'steps', tram: 'tram', apron: 'concrete', quay: 'quay', pier: 'pier',
  'pitch-hard': 'court', playground: 'rubber', runway: 'runway', industrial: 'concrete',
};

/** What a campus lays with grey interlocking stones. */
const PAVED: ReadonlySet<GroundId> = new Set<GroundId>(['road-cobble', 'sidewalk', 'path']);

/**
 * Look of one polygon, -1 = leave it to the terrain. Sidewalks change their paving from quarter to quarter, as each
 * municipality renews them street by street. `x`, `z` in world metres. `pavers`: the district lays everything with the same stones.
 */
export function lookOf(ground: GroundId, area: number, x: number, z: number, pavers = false): number {
  if (pavers && PAVED.has(ground)) return lookIndex('pavers');
  if (ground === 'sidewalk') {
    const r = hash2(Math.floor(x / 380), Math.floor(z / 380), 71) * 0.75 + hash2(Math.floor(x / 9), Math.floor(z / 9), 72) * 0.25;
    return lookIndex(r < 0.42 ? 'walk-interlock' : r < 0.74 ? 'walk-slab' : 'walk-stone');
  }
  if (ground === 'island') return lookIndex(area > 45 ? 'island-green' : 'island');
  const id = PLAIN[ground];
  return id ? lookIndex(id) : -1;
}
