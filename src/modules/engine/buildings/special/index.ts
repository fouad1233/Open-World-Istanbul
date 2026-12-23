import type { ColliderShape, MeshData, ModelBuilderApi, ModelNode, TileData } from '@contracts';
import { smallestBox, type BuildingPlan, type BuildingSpec } from '@kit/facade/index.ts';
import { MATERIALS } from '@kit/materials/table.ts';
import { buildModel } from '@kit/model/index.ts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';
import type { Soup, Triangles } from '../shell/soup.ts';
import { smallChurch } from './church.ts';
import { roundTower } from './tower.ts';

export interface Site {
  spec: BuildingSpec;
  /** Free space from left to right and from front to back, seen from the entrance. */
  width: number;
  depth: number;
}

/** Direction of Mecca from Istanbul, clockwise from north. The back wall of a mosque looks there. */
const QIBLA = (151.6 * Math.PI) / 180;

/**
 * Builders for the kinds of building that no facade can stand for. `faces` = compass direction the front wants to look
 * to, or null for the street side.
 */
const BUILDERS: Partial<Record<NonNullable<BuildingSpec['special']>, { faces: number | null; build(b: ModelBuilderApi, site: Site): void }>> = {
  mosque: { faces: QIBLA + Math.PI, build: (b, s) => neighbourhoodMosque(b, { width: Math.min(40, s.width), depth: Math.min(44, s.depth), seed: s.spec.seed % 100000 }) },
  church: { faces: -Math.PI / 2, build: smallChurch },
  tower: { faces: null, build: roundTower },
};

const WINDOW = MATERIALS.find((m) => m.id === 'window')!.index;
const GLASS = new Set(MATERIALS.filter((m) => m.renderClass === 'glass').map((m) => m.index));

/** Builds mosque, church or tower into the shared mesh of the tile. False when the ordinary walls have to do. */
export function buildSpecial(soup: Soup, solid: Triangles | null, tile: TileData, i: number, plan: BuildingPlan, lod: 0 | 1 | 2): boolean {
  const how = plan.spec.special ? BUILDERS[plan.spec.special] : undefined, b = tile.buildings;
  // Parts that float, and scraps of a larger complex, stay walls.
  if (!how || b.minHeight[i] > 0) return false;
  const box = smallestBox(b.xz, b.ringStart[b.polyStart[i]], b.ringStart[b.polyStart[i] + 1]);
  if (box.depth < 5.5) return false;
  let yaw = Math.atan2(-box.uz, box.ux), turned = false;
  if (how.faces === null) {
    const run = plan.runs.find((r) => r.flags & 4);
    if (run) [yaw, turned] = nearestAxis(yaw, Math.atan2(-run.nx, -run.nz));
  } else [yaw, turned] = nearestAxis(yaw, -how.faces);
  const width = turned ? box.depth : box.width, depth = turned ? box.width : box.depth;
  const model = buildModel((m) => how.build(m, { spec: plan.spec, width, depth }), { lod, seed: plan.spec.seed });
  const remap = (m: number): number => (GLASS.has(Math.floor(m)) ? WINDOW : m);
  const put = (mesh: MeshData, node: Pick<ModelNode, 'position'>, at?: { x: number; y: number; z: number; ry: number; s: number }): void => {
    const [px, py, pz] = node.position, lx = px + (at?.x ?? 0), lz = pz + (at?.z ?? 0), c = Math.cos(yaw), s = Math.sin(yaw);
    soup.stamp(mesh, box.cx + lx * c + lz * s, plan.base + py + (at?.y ?? 0), box.cz + lz * c - lx * s, yaw + (at?.ry ?? 0), at?.s ?? 1, remap);
  };
  for (const n of model.nodes) for (const cls of ['solid', 'glass'] as const) if (n.meshes[cls]) put(n.meshes[cls], n);
  for (const { node, matrices: m } of model.instances) for (let k = 0; k < m.length; k += 16) {
    const s = Math.hypot(m[k], m[k + 1], m[k + 2]);
    if (node.meshes.solid) put(node.meshes.solid, node, { x: m[k + 12], y: m[k + 13], z: m[k + 14], ry: Math.atan2(m[k + 8], m[k + 10]), s });
  }
  // The plinth carries the building down to the lowest ground.
  const drop = plan.base - plan.foot;
  soup.paint('limestone', 0xb9ad94, 0.9).frame({ x: box.cx, y: plan.foot, z: box.cz, tx: Math.cos(yaw), tz: -Math.sin(yaw), nx: Math.sin(yaw), nz: Math.cos(yaw) }).box(-width / 2, width / 2, 0, drop + 0.06, -depth / 2, depth / 2, 31);
  if (solid) for (const c of model.colliders) addCollider(solid, c, box.cx, plan.base, box.cz, yaw);
  return true;
}

/** The side of the rectangle that looks most in the wanted direction; `turned` = width and depth change places. */
function nearestAxis(yaw: number, wanted: number): [number, boolean] {
  let best = 0, least = Infinity;
  for (let k = 0; k < 4; k++) {
    const d = Math.abs(Math.atan2(Math.sin(yaw + (k * Math.PI) / 2 - wanted), Math.cos(yaw + (k * Math.PI) / 2 - wanted)));
    if (d < least) {
      least = d;
      best = k;
    }
  }
  return [yaw + (best * Math.PI) / 2, best % 2 === 1];
}

function addCollider(out: Triangles, c: ColliderShape, x: number, y: number, z: number, yaw: number): void {
  if (c.shape !== 'box' && c.shape !== 'cylinder') return;
  const [hx, hy, hz] = c.shape === 'box' ? c.halfExtents : [c.radius * 0.88, c.halfHeight, c.radius * 0.88], turn = yaw + (c.rotation?.[1] ?? 0);
  const cs = Math.cos(yaw), sn = Math.sin(yaw), ct = Math.cos(turn), st = Math.sin(turn), mx = x + c.center[0] * cs + c.center[2] * sn, mz = z + c.center[2] * cs - c.center[0] * sn, p: number[] = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const sy of [-1, 1]) p.push(mx + sx * hx * ct + sz * hz * st, y + c.center[1] + sy * hy, mz + sz * hz * ct - sx * hx * st);
  out.add(p, [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 7, 4, 7, 6, 6, 7, 1, 6, 1, 0, 1, 7, 5, 1, 5, 3]);
}
