import { expect, it } from 'vitest';
import { ModelBuilder } from '@kit/model/index.ts';
import { Skin } from '@kit/ottoman/interior-skin.ts';
import { paint } from './hall.ts';
import room from './index.ts';

it('keeps the budget of a great hall', () => {
  const k = new Skin(), b = new ModelBuilder({ seed: 'hall' });
  paint(k);
  room.build(b, { seed: 1 });
  const { triangles, nodes, instances, lights } = b.finish(), calls = [...nodes, ...instances.map((i) => i.node)].reduce((n, o) => n + Object.keys(o.meshes).length, 0);
  // Painted hall, sunbeams and halos are three more.
  expect(calls + 3).toBeLessThanOrEqual(12);
  expect(k.triangles + triangles).toBeLessThan(115_000);
  expect(lights.length).toBeLessThanOrEqual(12);
  // The way from the gate to the middle is free.
  const { position: [x, , z] } = room.spawn;
  for (const s of k.solids) expect(Math.abs(s.x - x) < (s.r ?? s.w! / 2) + 0.4 && s.z > z - 1 && s.z < 8, `solid at ${s.x}, ${s.z}`).toBe(false);
});
