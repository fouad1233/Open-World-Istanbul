import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { rectPlan } from '@kit/houses/index.ts';
import { Parts, woodenDoor } from '@kit/ottoman/index.ts';
import { paintedEaves } from '@kit/palace/index.ts';
import { BANDED, haremChimney, PLASTER, range, roofDome, type WindowRow } from './parts/range.ts';

const PLAN: readonly Vec2[] = [
  [57.5, -14.1], [56.6, -36], [47.9, -36], [47, -43.6], [33.8, -43.2], [34.2, -32.8], [15.4, -31.9], [14.2, -44.8], [-34, -39.6], [-90.8, -34.7], [-93.4, -17], [-93.4, -11.6], [-81.8, -11.8], [-82.1, -24],
  [-62.2, -24.4], [-62, 1], [-56.4, 1.6], [-56.6, 12.4], [-51.2, 12.6], [-51.4, 44.4], [-41, 44.6], [-30.4, 45.3], [-20.3, 45.4], [-20.1, 32.8], [-11.6, 32.8], [-11.2, 22.2], [5, 22.2], [5.4, 16.1], [14, 16.2], [12.8, 46.4], [66.8, 50.2], [67, 22.8], [66.2, 14.9], [65.7, -14],
];
/** Court of the concubines, court of the black eunuchs, court of the queen mother. */
const COURTS: ReadonlyArray<readonly Vec2[]> = [
  [[49.6, 38.2], [24.8, 37.4], [25, 29.6], [49.8, 30.4]], [[59.2, 18.8], [25.4, 16.6], [25.8, 9.2], [59, 11.4]], [[-7.6, -14.4], [-23.4, -13.6], [-24.2, -27.6], [-8.4, -28.4]],
];
/** Rooms that rise over the roofs: middle, size, height above the lower roof, dome or hipped roof. */
const UPPER = [
  { x: -16, z: 4, w: 17, d: 16, h: 5, dome: 7.2, name: 'Imperial Hall' }, { x: -46.4, z: 24, w: 10.4, d: 17, h: 5.4, dome: 4.6, name: 'Murad III' },
  { x: -34, z: 6, w: 13, d: 13, h: 3.8, dome: 0, name: 'Osman III' }, { x: 4, z: -4, w: 13, d: 15, h: 3.6, dome: 0, name: 'queen mother' },
  { x: 8, z: -24, w: 11, d: 11, h: 3.4, dome: 4.4, name: 'council of the mothers' }, { x: 58, z: 32, w: 14, d: 24, h: 3.6, dome: 0, name: 'hospital' },
  { x: 36, z: -20, w: 26, d: 12, h: 3.8, dome: 0, name: 'princes school' }, { x: -48, z: -31, w: 14, d: 9, h: 3, dome: 0, name: 'favourites' },
] as const;

/**
 * Harem: more than three hundred rooms grown together over 300 years, drawn as one irregular block with three courts, upper halls, rows of
 * windows down the slope to Gülhane, some fifty lead domes and tall chimneys. Origin = middle of the map outline, -Z looks to the second and third
 * court (south-east), y = 0 the floor of the courts. Plan and courts from the map; which room rises where follows the published plan of the palace, simplified.
 */
export default {
  build(b) {
    const parts = new Parts();
    const court: WindowRow = { y: 1.4, w: 1.2, h: 2.1, every: 3.8 }, slope: WindowRow[] = [-3.4, -7.6].map((y) => ({ y, w: 1.1, h: 1.9, every: 4.4, on: (i) => i >= 9 && i < PLAN.length - 1 }));
    range(b, parts, { plan: PLAN, courts: COURTS, h: 7, foot: 14, wall: BANDED, rows: [court, { y: 4.4, w: 1, h: 1.6, every: 3.8, kind: 'lattice' }, ...slope] });
    for (const u of UPPER) upperHall(b, parts, u);
    roofscape(b, parts);
    // Carriage Gate beside the council hall: the way in.
    b.at(28, 0, -32.6, () => { if (b.lod === 2) return; b.mat('marble').box(4, 5, 0.4, { skip: 'kb' }); woodenDoor(b, 2.6, 3.8, -0.22); });
    b.light([28, 4.6, -37], { color: '#ffcf90', intensity: 150, range: 14, when: 'night' }).anchor('door.main', [28, 0, -34.6]);
    b.light([-70, -8, 34], { color: '#ffd9a3', intensity: 700, range: 50, when: 'night', direction: [0.4, 0.6, -0.7], angle: 0.9 });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

function upperHall(b: ModelBuilderApi, parts: Parts, u: (typeof UPPER)[number]): void {
  const plan = rectPlan(u.w, u.d), y = 7.4;
  parts.at(b, { x: u.x, y, z: u.z }, () => {
    b.mat(...PLASTER).extrude(plan, u.h, { caps: 'none' });
    for (const [x, z, ry, w] of [[0, -u.d / 2, 0, u.w], [u.w / 2, 0, -Math.PI / 2, u.d], [0, u.d / 2, Math.PI, u.w], [-u.w / 2, 0, Math.PI / 2, u.d]] as const) {
      const n = Math.floor(w / 2.6);
      if (b.lod < 2) for (let k = 0; k < n; k++) parts.add('harem-upper', { x: x + ((k - (n - 1) / 2) * w * Math.cos(ry)) / n, y: 1.4, z: z - ((k - (n - 1) / 2) * w * Math.sin(ry)) / n, ry }, (p) => {
        p.mat('window').quad([0.6, 0, -0.04], [-0.6, 0, -0.04], [-0.6, 1.8, -0.04], [0.6, 1.8, -0.04]);
        if (p.detail) p.mat('wood-dark', '#6b4a30').box(1.44, 0.12, 0.1, { y: 1.8, z: -0.05, skip: 'k' }).box(1.44, 0.12, 0.1, { y: -0.12, z: -0.05, skip: 'k' }).box(0.06, 1.8, 0.06, { z: -0.05, skip: 'ktb' });
      });
    }
    parts.at(b, { x: 0, y: u.h, z: 0 }, () => {
      if (b.lod < 2) paintedEaves(b, { plan, out: 1.3, rise: 0.8, inner: 1 });
      b.mat('lead').extrude(rectPlan(u.w - 1.4, u.d - 1.4), u.dome ? 0.9 : 2.6, { y: b.lod < 2 ? 0.7 : 0, taper: u.dome ? 0.85 : 0.25 });
      if (u.dome) roofDome(b, parts, [0, 1.5, 0], u.dome, 1.6);
    });
  });
}

const inside = (ring: readonly Vec2[], x: number, z: number): boolean => ring.reduce((odd, [ax, az], i) => {
  const [cx, cz] = ring[(i + 1) % ring.length]!;
  return az > z !== cz > z && x < ((cx - ax) * (z - az)) / (cz - az) + ax ? !odd : odd;
}, false);

/** Little domes and chimneys wherever the lower roof is free. */
function roofscape(b: ModelBuilderApi, parts: Parts): void {
  const free = (x: number, z: number, r: number): boolean => [[r, r], [r, -r], [-r, r], [-r, -r]].every(([dx, dz]) => inside(PLAN, x + dx!, z + dz!) && !COURTS.some((c) => inside(c, x + dx!, z + dz!)))
    && UPPER.every((u) => Math.abs(x - u.x) > u.w / 2 + r || Math.abs(z - u.z) > u.d / 2 + r);
  let n = 0;
  for (let x = -88; x < 66; x += 7.6) for (let z = -40; z < 48; z += 7.6) {
    const px = x + (b.random() - 0.5) * 1.6, pz = z + (b.random() - 0.5) * 1.6, r = [2.6, 2.1, 1.7][Math.floor(b.random() * 3)]!, kind = b.random();
    if (!free(px, pz, r + 0.5)) continue;
    if (kind < 0.72) { if (b.lod < 2 || n++ % 3 === 0) roofDome(b, parts, [px, 8, pz], r, 0.7); }
    else haremChimney(b, parts, px, 8, pz, kind < 0.88 ? 4.6 : 6);
  }
}
