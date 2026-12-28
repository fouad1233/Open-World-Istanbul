import { describe, expect, it } from 'vitest';
import { interiorIds, loadInterior } from '../catalogue.ts';
import { underfoot } from './underfoot.ts';

describe('underfoot', () => {
  const room = {
    plan: { floors: [{ min: [-3, -2], max: [3, 2], mat: 'parquet' }, { min: [3, -2], max: [5, 2], mat: 'terrazzo' }], walls: [] },
    furniture: [{ kind: 'rug', at: [1, 0], w: 2, d: 1, yaw: Math.PI / 2 }, { kind: 'sofa', at: [-2, 0] }],
  } as const;
  it('knows the rug, turned as it lies, and the floor beside it', () => {
    expect(underfoot(room, 1, 0.9)).toBe('carpet');
    expect(underfoot(room, 1.8, 0)).toBe('wood');
    expect(underfoot(room, -2, 0)).toBe('wood');
    expect(underfoot(room, 4, 0)).toBe('tile');
    expect(underfoot(room, 9, 0)).toBeNull();
  });
  it('has an answer where the player enters every room of the game', async () => {
    for (const id of interiorIds()) {
      const def = await loadInterior(id), [x, , z] = def.spawn.position;
      expect(underfoot(def, x, z), id).not.toBeNull();
    }
  });
});
