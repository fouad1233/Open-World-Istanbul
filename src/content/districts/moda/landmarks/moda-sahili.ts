import type { LandmarkBuilder } from '@contracts';

/** How far the shore runs inland per metre to the east: read off the map. */
const SLOPE = 0.127;

/** The breakwater rocks of the Moda shore, about 100 m: boulders from the water line up, the flat ones are seats. Sea at −Z. */
export default {
  build(b) {
    const rocks = Array.from({ length: 150 }, (_, i) => {
      const x = -48 + (i % 50) * 1.96 + b.random() * 1.2, row = Math.floor(i / 50);
      return { x, y: -0.45 + row * 0.28 + b.random() * 0.2, z: -x * SLOPE - 2.6 + row * 1.5 + b.random(), ry: b.random() * 6.28, s: 0.8 + b.random() * 0.55 };
    });
    const ring = (rx: number, rz: number, turn: number): [number, number][] => Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + turn;
      return [Math.cos(a) * rx * (1 + 0.2 * Math.sin(i * 2.3 + turn * 7)), Math.sin(a) * rz * (1 + 0.2 * Math.cos(i * 3.1 + turn * 5))];
    });
    for (let k = 0; k < 3; k++) {
      const mine = rocks.filter((_, i) => i % 3 === k);
      b.instances(b.lod === 0 ? mine : mine.filter((_, i) => i % 2 === 0), (r) => {
        r.mat('granite', ['#8d877c', '#9b9588', '#79746b'][k]!);
        if (b.lod > 0) return void r.box(2.4, 0.9, 1.8);
        // a boulder: broad at the waterline, a tilted flat top to sit on
        r.at(0, -0.8, 0, (t) => t.extrude(ring(1.05, 0.85, k), 1.25, {})).at(0.1, 0.45, 0, (t) => t.extrude(ring(0.82, 0.66, k + 1.4), 0.35, {}));
      });
    }
    for (let i = -4; i <= 4; i++) b.collideBox(10.9, 0.75, 3, { x: i * 10.8, z: -i * 10.8 * SLOPE - 1 });
    for (let i = 1; i <= 4; i++) {
      const x = -50 + i * 19;
      b.anchor(`sit.${i}`, [x, 0.9, -x * SLOPE - 0.5], 0);
    }
  },
} satisfies LandmarkBuilder;
