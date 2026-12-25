import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { LandmarkBuilder } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
const files = import.meta.glob<LandmarkBuilder>('../{buyukada,heybeliada,kinaliada-burgazada}/landmarks/*.ts', { eager: true, import: 'default' });
it('measures', () => {
  for (const d of ['buyukada', 'heybeliada', 'kinaliada-burgazada']) {
    const path = `src/content/districts/${d}/district.json`;
    const m = JSON.parse(readFileSync(path, 'utf8'));
    for (const l of m.landmarks) {
      const key = Object.keys(files).find((k) => k.endsWith(`${l.file}.ts`) && (k.includes(`/${d}/`) || (d === 'buyukada' && !k.includes('heybeliada') && !k.includes('kinaliada-'))))!;
      const model = buildModel((b) => files[key]!.build(b, { lod: 0 }), { lod: 0, seed: l.id });
      const { min, max } = model.bounds;
      l.height = Math.round(max[1] * 10) / 10;
      l.radius = Math.ceil(Math.max(Math.hypot(min[0], min[2]), Math.hypot(max[0], max[2]), Math.hypot(min[0], max[2]), Math.hypot(max[0], min[2])));
      console.log(d, l.id, l.height, l.radius, min[1].toFixed(1), (max[0] - min[0]).toFixed(0), (max[2] - min[2]).toFixed(0));
    }
    writeFileSync(path, JSON.stringify(m, null, 1) + '\n');
  }
});
