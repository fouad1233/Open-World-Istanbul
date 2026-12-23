import type { GameContext, RenderClass, MeshData } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import { PROPS } from '@kit/props/index.ts';
import { OWN_MODELS, type Draw } from './models.ts';

/** Shape of one kind of thing, moved so that its middle is the origin: it turns around its middle when it falls. */
export interface Look {
  key: string;
  /** Half edges of the box around it, metres. */
  half: { x: number; y: number; z: number };
  meshes: ReadonlyArray<readonly [RenderClass, MeshData]>;
}

/** Thinner things sink into cobbles and slip through the ground. */
const THINNEST = 0.012;
const cache = new Map<string, Look>();

/** Prop of the item, own model, or a small parcel for what nobody has drawn yet. */
export function lookOf(ctx: GameContext, item: string): Look {
  const { services } = ctx, def = services.tryGet('inventory')?.items.get(item);
  const prop = def?.prop ?? services.tryGet('combat')?.weapons.get(item)?.prop ?? item;
  const draw: Draw | undefined = OWN_MODELS[item] ?? (PROPS[prop] ? (b) => PROPS[prop]!.build(b, { seed: 1 }) : OWN_MODELS[def?.kind === 'trash' ? 'trash' : 'parcel']);
  return makeLook(OWN_MODELS[item] ? item : PROPS[prop] ? prop : def?.kind === 'trash' ? 'trash' : 'parcel', draw!);
}

export function makeLook(key: string, draw: Draw): Look {
  const known = cache.get(key);
  if (known) return known;
  const data = buildModel(draw), { min, max } = data.bounds;
  const middle = [0, 1, 2].map((i) => (min[i]! + max[i]!) / 2);
  const meshes: Array<readonly [RenderClass, MeshData]> = [];
  for (const node of data.nodes) {
    for (const [cls, mesh] of Object.entries(node.meshes) as Array<[RenderClass, MeshData]>) {
      // Movable parts of a hand prop do not move on the ground; their pivot is enough to place them.
      const positions = mesh.positions.slice();
      for (let i = 0; i < positions.length; i++) positions[i] = positions[i]! + node.position[i % 3]! - middle[i % 3]!;
      meshes.push([cls, { ...mesh, positions }]);
    }
  }
  const half = { x: Math.max(THINNEST, (max[0] - min[0]) / 2), y: Math.max(THINNEST, (max[1] - min[1]) / 2), z: Math.max(THINNEST, (max[2] - min[2]) / 2) };
  const look: Look = { key, half, meshes };
  cache.set(key, look);
  return look;
}
