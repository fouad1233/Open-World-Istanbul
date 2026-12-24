import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { quaySteps, seaRailing, teaGlass, teaKiosk } from '@kit/waterfront/index.ts';

const W = 50, TIER = 0.42, RUN = 0.95, BACK = 5.6, TIERS = 4, KILIMS = ['#b8322c', '#c98a2b', '#2f6a78', '#8a3d63'];

/**
 * The steps of Salacak: people sit on cushions, drink tea and wait until the sun goes down behind the old city, with the Maiden's Tower in front.
 * The origin is the edge of the quay in the middle of the steps, -Z looks to the sea (228 degrees), y = 0 is the walkway.
 */
export default {
  build(b) {
    quaySteps(b, { w: W, sea: 1.5, style: 'seats', color: '#cbc4b4' });
    b.mat('concrete', '#b5afa2').box(W + 12, 3.4, 1, { x: -3, y: -3.44, z: 0.5 }).mat('paving-slab', '#cdc6b8').box(W + 12, 0.04, BACK, { x: -3, z: BACK / 2 });
    // Upper tiers climb to the lawn along the road.
    b.mat('limestone', '#d3ccbd');
    for (let i = 0; i < TIERS; i++) b.box(W, (i + 1) * TIER + 1, RUN, { y: -1, z: BACK + (i + 0.5) * RUN, bevel: b.detail ? 0.025 : 0 }).collideBox(W, (i + 1) * TIER + 1, RUN, { y: -1, z: BACK + (i + 0.5) * RUN });
    b.box(W, 1.4, 2.6, { y: TIERS * TIER - 1.4, z: BACK + TIERS * RUN + 1.3 }).collideBox(W, 1.4, 2.6, { y: TIERS * TIER - 1.4, z: BACK + TIERS * RUN + 1.3 });   // walk behind the last row
    b.box(0.5, TIERS * TIER + 1.2, TIERS * RUN + 0.2, { x: W / 2 + 0.25, y: -1, z: BACK + 2 * RUN }).box(0.5, TIERS * TIER + 1.2, TIERS * RUN + 0.2, { x: -W / 2 - 0.25, y: -1, z: BACK + 2 * RUN });
    b.at(-W / 2 - 4.2, 0, 3.6, () => {
      teaKiosk(b, { name: 'SALACAK ÇAYI', color: '#2f6670' });
      if (b.detail) b.mat('iron-black').box(0.02, 0.5, 0.02, { y: 2.35, z: -0.8 });   // cord of the lamp
    });
    if (b.lod === 2) return;
    if (b.detail) for (const x of [-17, 0, 17]) for (let i = 0; i < TIERS; i++) b.mat('limestone', '#e0dacc').box(1.6, TIER / 2, RUN / 2, { x, y: i * TIER, z: BACK + (i - 0.25) * RUN });
    cushions(b);
    lamps(b);
    if (b.detail) seaRailing(b, [[-W / 2, 0, 0], [-W / 2 - 9, 0, 0]], { style: 'chain' });
  },
} satisfies LandmarkBuilder;

/** Rows that people sit on: height, middle of the cushion. */
const ROWS: ReadonlyArray<readonly [y: number, z: number]> = [[-TIER, -1.15], [0, -0.35], ...Array.from({ length: TIERS - 1 }, (_, i) => [(i + 1) * TIER, BACK + (i + 0.4) * RUN] as const)];

/**
 * Cushions on which district.json seats somebody all day: row of `ROWS`, middle of the pair.
 * The people sit on the left cushion (-x) or on both; move them there when you move these.
 */
const TAKEN: ReadonlyArray<readonly [row: number, x: number]> = [[2, -20], [3, -13], [4, -9], [2, -6], [1, -3.5], [2, 6], [0, 8], [3, 11], [4, 20]];

/** Kilim cushions in twos and threes, a low tray with tea between them. */
function cushions(b: ModelBuilderApi): void {
  const spots: Array<Array<{ x: number; y: number; z: number; ry: number }>> = [[], [], [], []], trays: Array<{ x: number; y: number; z: number }> = [];
  let seat = 0;
  const pair = (y: number, z: number, x: number): void => {
    const color = Math.floor(b.random(0, 4));
    for (const s of [-1, 1]) spots[(color + (s > 0 ? 1 : 0)) % 4]!.push({ x: x + s * 0.52, y, z, ry: b.random(-0.12, 0.12) });
    trays.push({ x, y, z: z + 0.05 });
  };
  ROWS.forEach(([y, z], row) => {
    const taken = TAKEN.filter(([r]) => r === row).map(([, x]) => x);
    for (const x of taken) pair(y, z, x);
    for (let x = -W / 2 + 2.5 + b.random(0, 1); x < W / 2 - 2.5; x += b.random(2.6, 4.4)) {
      if ([-17, 0, 17].some((s) => Math.abs(x - s) < 1.7) || Math.abs(x) > W / 2 - 2.6 || taken.some((s) => Math.abs(x - s) < 2.2)) continue;
      pair(y, z, x);
      if (seat < 14 && b.random() < 0.55) b.anchor(`sit.${++seat}`, [x - 0.52, y + 0.11, z], 0);
    }
  });
  spots.forEach((places, k) => { if (places.length) b.instances(places, (c) => void c.mat('kilim', KILIMS[k]).box(0.5, 0.11, 0.5, c.detail ? { round: 0.045 } : { skip: 'b' })); });
  if (!b.detail) return;
  b.instances(trays, (c) => {
    c.mat('brass', '#c9a25a').cylinder(0.19, 0.02, { segments: 16 });
    for (const s of [-0.07, 0.07]) c.at(s, 0.02, 0, () => teaGlass(c));
  });
}

/** Posts behind the walkway with strings of warm bulbs. */
function lamps(b: ModelBuilderApi): void {
  const n = 6, step = W / (n - 1), h = 3.6, z = BACK - 0.35, post = (i: number): number => -W / 2 + i * step;
  b.mat('iron-black');
  for (let i = 0; i < n; i++) b.cylinder(0.05, h, { x: post(i), z, segments: b.detail ? 8 : 4 });
  const bulbs = [];
  for (let i = 0; i + 1 < n; i++) {
    if (b.detail) b.cable([post(i), h, z], [post(i + 1), h, z], 0.55, 0.012);
    for (let k = 1; k < 10; k++) { const t = k / 10; bulbs.push({ x: post(i) + t * step, y: h - 0.55 * 4 * t * (1 - t) - 0.1, z }); }
    b.light([post(i) + step / 2, h - 0.7, z], { color: '#ffc983', intensity: 55, range: 10, when: 'night' });
  }
  b.instances(bulbs, (c) => void c.mat('lamp', '#ffdca0').sphere(0.055, { segments: c.detail ? 8 : 4 }));
}
