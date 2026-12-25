import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** Selimiye Barracks (rebuilt 1827–1853): a ring of long three-storey wings round a parade ground with a square tower and pointed
 *  lead cap at each corner. Outline fitted to the map (258 × 190 m, wings 21 m); heights estimated from photographs.
 *  Origin: middle of the parade ground; −Z is the south-west front. */
const W = 258, D = 190, T = 21, H = 17, TOWER = 19, TH = 31;
const STONE = '#e6d3a3', TRIM = '#f1e8d0';

/** Rows of windows on a wall that faces −Z, `length` wide, centred on the origin. */
function windows(b: ModelBuilderApi, length: number, rows: readonly number[]): void {
  if (b.lod === 2) return;
  const n = Math.floor((length - 2) / 3.6), x0 = -((n - 1) * 3.6) / 2;
  if (b.lod === 1) {
    for (const y of rows) b.mat('glass-dark').box(length - 4, 2, 0.1, { y, z: -0.03 });
    return;
  }
  for (const y of rows) {
    const at = Array.from({ length: n }, (_, i) => ({ x: x0 + i * 3.6, y, z: -0.04 }));
    b.instances(at, (c) => { c.mat('limestone-pale', TRIM).box(1.7, 2.6, 0.08, { y: -0.2 }); c.mat('glass-dark').box(1.25, 2.1, 0.08, { z: -0.04 }); });
  }
}

function wing(b: ModelBuilderApi, length: number): void {
  b.mat('plaster', STONE).box(length, H, T);
  b.collideBox(length, H, T);
  b.mat('limestone-pale', TRIM).box(length, 0.5, T + 0.9, { y: H });
  b.mat('roof-tile').roof('hip', length, T + 0.6, 4.6, { y: H + 0.5 });
  if (b.lod === 0) b.mat('limestone-pale', TRIM).box(length, 0.3, T + 0.4, { y: 5.4 });
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.at(0, 0, -T / 2, (d) => windows(d, length, [1.8, 7, 12.2])));
}

function tower(b: ModelBuilderApi): void {
  b.mat('plaster', STONE).box(TOWER, TH, TOWER);
  b.collideBox(TOWER, TH, TOWER);
  b.mat('limestone-pale', TRIM);
  for (const y of [H, 25, TH]) b.box(TOWER + 1, 0.6, TOWER + 1, { y });
  b.box(TOWER * 0.66, 4.2, TOWER * 0.66, { y: TH });
  b.mat('lead').lathe([[TOWER * 0.52, TH + 4.2], [TOWER * 0.33, TH + 6.6], [TOWER * 0.22, TH + 10], [0.35, TH + 19], [0, TH + 19.2]], { segments: 8 });
  b.mat('gold').cone(0.3, 2.2, { y: TH + 19 });
  for (let i = 0; i < 4; i++) b.at({ ry: (i * Math.PI) / 2 }, (c) => c.at(0, 0, -TOWER / 2, (d) => windows(d, TOWER, [1.8, 7, 12.2, 19.5, 26.6])));
}

export default {
  build(b) {
    for (const s of [-1, 1]) {
      b.at(0, 0, s * (D / 2 - T / 2), (c) => wing(c, W - TOWER));
      b.at({ x: s * (W / 2 - T / 2), ry: Math.PI / 2 }, (c) => wing(c, D - TOWER));
      for (const q of [-1, 1]) b.at(s * (W / 2 - TOWER / 2 + 1.2), 0, q * (D / 2 - TOWER / 2 + 1.2), tower);
    }
    // Main gate: a projecting middle with pediment, tall arched door and flag.
    b.at(0, 0, -D / 2 - 0.9, (c) => {
      c.mat('plaster', STONE).box(30, H + 2, 2.6);
      c.mat('limestone-pale', TRIM).box(31, 0.7, 3.4, { y: H + 2 });
      c.mat('limestone-pale', TRIM).roof('gable', 30, 3, 4, { y: H + 2.7 });
      if (c.lod === 2) return;
      c.mat('wood-dark').box(5, 7.4, 0.2, { z: -1.35 });
      c.mat('limestone-pale', TRIM);
      for (const x of [-13, -8, -4, 4, 8, 13]) c.box(0.9, H + 1.6, 0.6, { x, z: -1.45 });
      for (const x of [-10.5, -6, 6, 10.5]) for (const y of [2, 8, 13.4]) c.mat('glass-dark').box(1.6, 2.8, 0.1, { x, y, z: -1.33 });
      c.mat('iron-black').box(0.2, 11, 0.2, { y: H + 6 });
      c.mat('plastic', '#e30a17').box(4.4, 2.8, 0.06, { x: 2.3, y: H + 14 });
    });
    b.anchor('photo.1', [0, 0, -D / 2 - 60], Math.PI);
  },
} satisfies LandmarkBuilder;
