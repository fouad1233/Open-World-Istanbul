import type { PhysicsLayer } from '@contracts';

/** Order = bit number inside Rapier's 16 bit masks. */
export const LAYERS: readonly PhysicsLayer[] = ['terrain', 'static', 'vehicle', 'character', 'prop', 'sensor', 'tunnel'];

const bits = (layers: readonly PhysicsLayer[]): number => layers.reduce((mask, l) => mask | (1 << LAYERS.indexOf(l)), 0);

const MOVING: readonly PhysicsLayer[] = ['vehicle', 'character', 'prop'];
const GROUND: readonly PhysicsLayer[] = ['terrain', 'static', 'tunnel'];
const EVERYTHING = 0xffff;

/** What each layer touches. The table is symmetric: Rapier needs both sides to agree. */
const TOUCHES: Record<PhysicsLayer, readonly PhysicsLayer[]> = {
  terrain: MOVING,
  static: MOVING,
  tunnel: MOVING,
  vehicle: [...GROUND, ...MOVING, 'sensor'],
  character: [...GROUND, ...MOVING, 'sensor'],
  prop: [...GROUND, ...MOVING, 'sensor'],
  sensor: MOVING,
};

/** Rapier packs membership into the upper and the filter into the lower 16 bits. */
const pack = (member: number, filter: number): number => ((member << 16) | filter) >>> 0;

const OPEN = Object.fromEntries(LAYERS.map((l) => [l, pack(bits([l]), bits(TOUCHES[l]))])) as Record<PhysicsLayer, number>;
const UNDERGROUND = Object.fromEntries(LAYERS.map((l) => [l, pack(bits([l]), bits(TOUCHES[l].filter((t) => t !== 'terrain')))])) as Record<PhysicsLayer, number>;

export function layerGroups(layer: PhysicsLayer, underground = false): number {
  return (underground ? UNDERGROUND : OPEN)[layer];
}

/** Groups value of a ray or a probe that sees these layers. */
export function queryGroups(layers?: readonly PhysicsLayer[]): number {
  return layers ? pack(EVERYTHING, bits(layers)) : pack(EVERYTHING, EVERYTHING);
}

/** Layer of a collider that was made with `layerGroups`. */
export function layerOfGroups(groups: number): PhysicsLayer {
  return LAYERS[31 - Math.clz32(groups >>> 16)] ?? 'static';
}
