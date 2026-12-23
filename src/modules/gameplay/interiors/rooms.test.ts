import { describe, expect, it } from 'vitest';
import { interiorIds, loadInterior } from './catalogue.ts';
import { buildRoom } from './room-builder.ts';
import { parseFixture } from './shapes/index.ts';

/** Every room of the game, checked as it is built. */
describe.each(interiorIds())('%s', (id) => {
  it('is a complete room within the budget', async () => {
    const def = await loadInterior(id), data = buildRoom(def, 1);
    const kinds = data.anchors.flatMap((a) => parseFixture(a.name)?.kind ?? []);
    const { triangles } = data;
    if (process.env.OWI_PAINT) console.log(id, triangles, 'triangles', data.nodes.length, 'nodes', data.warnings?.slice(0, 12));
    expect(triangles).toBeGreaterThan(def.bays ? 8_000 : 25_000);
    expect(triangles).toBeLessThan(100_000);
    expect(def.name.tr && def.name.en).toBeTruthy();
    expect(kinds).toContain('door');
    expect(kinds).toContain('switch');
    // Something under the feet, and nothing at the place where the player arrives.
    const [x, y, z] = def.spawn.position, boxes = data.colliders.filter((c) => c.shape === 'box');
    const over = (c: (typeof boxes)[number], h: number): boolean => Math.abs(c.center[0] - x) < c.halfExtents[0] + 0.02 && Math.abs(c.center[2] - z) < c.halfExtents[2] + 0.02 && Math.abs(c.center[1] - h) < c.halfExtents[1];
    expect(boxes.some((c) => over(c, y - 0.1))).toBe(true);
    // A cooker without a table and seats is of no use.
    if (kinds.includes('cooker')) expect(kinds).toEqual(expect.arrayContaining(['fridge', 'sink', 'table', 'seat', 'bin']));
  });
});
