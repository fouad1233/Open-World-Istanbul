import type { ColliderShape, ModelData, Vec3 } from '@contracts';
import { describe, expect, it } from 'vitest';
import { interiorIds, loadInterior } from './catalogue.ts';
import { buildRoom } from './room-builder.ts';
import { parseFixture } from './shapes/index.ts';

const CELL = 0.1, BODY = 0.27;
/** Things one walks up to, and how close one has to get. */
const REACH: Record<string, number> = { door: 1, cooker: 1.1, fridge: 1.1, sink: 1.1, bin: 1.1, shower: 1.1, basin: 1.1, toilet: 1.2, wardrobe: 1.2, television: 1.6, radio: 1.4, 'balcony-door': 1, switch: 1, bed: 2.2, table: 1.3, cat: 1.7, garage: 1.6, mirror: 1.4, seat: 1.3 };

/** Floor plan as a grid: `#` closed, `.` free, `+` reached from the place where the player arrives. */
function walk(data: ModelData, size: { x: number; z: number }, spawn: Vec3): { reached(x: number, z: number, within: number): boolean; picture: string } {
  const nx = Math.ceil((size.x + 4) / CELL), nz = Math.ceil((size.z + 6) / CELL), x0 = (-nx * CELL) / 2, z0 = (-nz * CELL) / 2, grid = new Uint8Array(nx * nz);
  const solid = data.colliders.filter((c) => blocks(c));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (solid.some((c) => inside(c, x0 + i * CELL, z0 + j * CELL))) grid[j * nx + i] = 1;
  const at = (x: number, z: number): number => Math.round((z - z0) / CELL) * nx + Math.round((x - x0) / CELL), queue = [at(spawn[0], spawn[2])];
  while (queue.length) {
    const k = queue.pop()!;
    if (k < 0 || k >= grid.length || grid[k]) continue;
    grid[k] = 2;
    queue.push(k - 1, k + 1, k - nx, k + nx);
  }
  return {
    reached: (x, z, within) => grid.some((v, k) => v === 2 && Math.hypot(x0 + (k % nx) * CELL - x, z0 + Math.floor(k / nx) * CELL - z) < within),
    picture: Array.from({ length: Math.floor(nz / 2) }, (_, j) => Array.from(grid.subarray(j * 2 * nx, (j * 2 + 1) * nx), (v) => '.#+'[v]).join('')).join('\n'),
  };
}

type Solid = Extract<ColliderShape, { shape: 'box' | 'cylinder' }>;

/** Between shin and face height: one cannot walk there. */
function blocks(c: ColliderShape): c is Solid {
  if (c.shape !== 'box' && c.shape !== 'cylinder') return false;
  const y = c.center[1], half = c.shape === 'box' ? c.halfExtents[1] : c.halfHeight;
  return y + half > 0.25 && y - half < 1.7;
}

function inside(c: Solid, x: number, z: number): boolean {
  const dx = x - c.center[0], dz = z - c.center[2];
  if (c.shape === 'cylinder') return Math.hypot(dx, dz) < c.radius + BODY;
  const yaw = c.rotation?.[1] ?? 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
  return Math.abs(dx * cos - dz * sin) < c.halfExtents[0] + BODY && Math.abs(dx * sin + dz * cos) < c.halfExtents[2] + BODY;
}

/** Every room of the game, checked as it is built. */
describe.each(interiorIds())('%s', (id) => {
  it('is a complete room within the budget, and everything in it can be reached', async () => {
    const def = await loadInterior(id), data = buildRoom(def, 1), { triangles } = data;
    const fixtures = data.anchors.flatMap((a) => {
      const f = parseFixture(a.name);
      return f ? [{ ...f, at: a.position }] : [];
    });
    const kinds = fixtures.map((f) => f.kind);
    expect(triangles).toBeGreaterThan(def.bays ? 8_000 : 25_000);
    expect(triangles).toBeLessThan(95_000);
    expect(data.warnings ?? []).toEqual([]);
    expect(def.name.tr && def.name.en).toBeTruthy();
    expect(kinds).toEqual(expect.arrayContaining(['door', 'switch']));
    // A cooker without a table and seats is of no use.
    if (kinds.includes('cooker')) expect(kinds).toEqual(expect.arrayContaining(['fridge', 'sink', 'table', 'seat', 'bin']));

    const plan = walk(data, def.size, def.spawn.position);
    if (process.env.OWI_PAINT) console.log(`${id}: ${triangles} triangles, ${data.nodes.length} nodes\n${plan.picture}`);
    const far = fixtures.filter((f) => REACH[f.kind] && !plan.reached(f.at[0], f.at[2], REACH[f.kind]!)).map((f) => f.id);
    expect(far).toEqual([]);
    // Nobody can walk out through a wall.
    expect(plan.reached(0, -def.size.z / 2 - 2, 0.3)).toBe(false);
  });
});
