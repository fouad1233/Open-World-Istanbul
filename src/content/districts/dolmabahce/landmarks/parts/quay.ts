import type { ModelBuilderApi } from '@contracts';
import { crystalLamp, ironGate, palaceFence } from '@kit/palace/index.ts';
import { withParts } from '@kit/ottoman/index.ts';
import { quayWall } from '@kit/waterfront/index.ts';

/** Height of the walk above the sea. */
export const QUAY = 1.85;
/** Width of the paved walk. */
const DEEP = 11;
/** Clear width of a water gate. */
const GATE = 4.4;

/** Marble quay of the palace: wall to the sea at z = 0 (sea to -Z), paved walk behind it, iron fence with urns, tall water gates with steps between crystal lamps. */
export function palaceQuay(b: ModelBuilderApi, o: { length: number; /** Middles of the water gates. */ gates: readonly number[] }): void {
  const half = o.length / 2, fence = 1.5, span = GATE + 2.1;
  b.solid(() => b.mat('paving-slab', '#cfc9bc').box(o.length, 3.4, DEEP, { y: -3.4, z: DEEP / 2, skip: 'b' }));
  if (b.lod === 2) {
    b.mat('limestone-pale');
    for (const x of o.gates) for (const s of [1, -1]) b.box(1, 5.6, 1, { x: x + s * 2.8, z: fence });
    return;
  }
  quayWall(b, [[half, 0, 0], [-half, 0, 0]], { style: 'stone', sea: QUAY, bollards: 22, ladders: 60, tyres: 0, rings: 16 });
  withParts(b, undefined, (parts) => {
    const stops = [half, ...o.gates.flatMap((x) => [x + span / 2, x - span / 2]), -half];
    for (let i = 0; i < stops.length; i += 2) {
      const from = stops[i]!, to = stops[i + 1]!;
      if (from - to > 2) parts.at(b, { x: (from + to) / 2, z: fence }, () => palaceFence(b, { length: from - to, bay: 5, h: 2.1, urns: 2 }, parts));
    }
    for (const x of o.gates) {
      b.at(x, 0, fence, () => ironGate(b, { w: GATE, h: 4.2, open: 0.9 }));
      if (b.detail) for (const s of [1, -1]) b.at(x + s * 4.4, 0, fence + 2.4, () => crystalLamp(b, { arms: 4, light: s > 0 }));
    }
  });
  o.gates.forEach((x, i) => b.anchor(`photo.${i + 1}`, [x, 0, 7], 0));
}
