import { describe, expect, it } from 'vitest';
import { RoomBuilder } from '../room-builder.ts';
import { parseFixture, SHAPES } from './index.ts';

describe('fixtures', () => {
  it('reads names', () => {
    expect(parseFixture('fixture.lamp-floor.salon.2')).toEqual({ kind: 'lamp-floor', id: 'lamp-floor.salon.2', group: 'salon' });
    expect(parseFixture('fixture.cooker')).toEqual({ kind: 'cooker', id: 'cooker', group: '' });
    expect(parseFixture('door.main')).toBeNull();
  });

  it.each(Object.keys(SHAPES))('%s draws finite geometry inside its budget', (kind) => {
    const b = new RoomBuilder();
    b.at({ x: 3, ry: 1 }, (c) => c.anchor(`fixture.${kind}.a.1`, [0, 0, 0], 0.5));
    const data = b.finish();
    expect(data.triangles).toBeLessThan(7000);
    for (const n of data.nodes) for (const m of Object.values(n.meshes)) expect(m.positions.every(Number.isFinite)).toBe(true);
    expect(data.anchors).toHaveLength(1);
    // Fixtures stand on their frame; only things hanging from the ceiling go below it.
    if (!['lamp-ceiling', 'switch', 'lamp-wall'].includes(kind) && data.triangles) expect(data.bounds.min[1]).toBeGreaterThan(-0.02);
  });

  it('says which fixtures exist', () => {
    expect(() => new RoomBuilder().anchor('fixture.jacuzzi', [0, 0, 0])).toThrow(/cooker/);
  });
});
