import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { polygonOutline, ringLoft } from '@kit/ottoman/shapes.ts';
import { row } from './parts/row.ts';

/**
 * German Fountain, 1901, built in Germany in memory of the visit of Wilhelm II. A neo-Byzantine octagon of 9.3 m (map): eight dark green
 * columns of porphyry on a marble basin, a dome with gold mosaic inside. Origin: middle; the stairs look to −Z.
 */
const FLOOR = 1.55, COLUMN = 2.75, RING = 3.35, SIDE = RING * 2 * Math.tan(Math.PI / 8), SPRING = FLOOR + 0.6 + COLUMN;
const PORPHYRY = '#33463c', MARBLE = '#e6e0d2';

function basinSide(b: ModelBuilderApi): void {
  // A trough of marble, a panel with moulded frame and the tap over it.
  b.mat('marble', '#efe9dc').box(2.3, 0.14, 0.9, { z: -0.42 }).box(2.3, 0.62, 0.12, { z: -0.86 }).box(0.12, 0.62, 0.8, { x: 1.09, z: -0.44 }).box(0.12, 0.62, 0.8, { x: -1.09, z: -0.44 });
  b.mat('glass-dark', '#4d7580').box(2.05, 0.02, 0.7, { y: 0.44, z: -0.45, skip: 'b' });
  if (!b.detail) return;
  b.mat('marble', '#d7cfbf').box(1.9, 0.06, 0.05, { y: 1.3, z: -0.02 }).box(1.9, 0.06, 0.05, { y: 0.72, z: -0.02 }).box(0.06, 0.6, 0.05, { x: 0.92, y: 0.72, z: -0.02 }).box(0.06, 0.6, 0.05, { x: -0.92, y: 0.72, z: -0.02 });
  b.mat('brass').cylinder(0.11, 0.05, { y: 0.98, z: -0.05, segments: 10 }).tube([[0, 1.02, -0.02], [0, 1.03, -0.22], [0, 0.9, -0.28]], 0.025, { segments: 6 });
}

function column(b: ModelBuilderApi): void {
  b.mat('marble', MARBLE).box(0.62, 0.14, 0.62).lathe([[0.3, 0.14], [0.31, 0.22], [0.25, 0.27], [0.27, 0.34], [0.22, 0.38]], { segments: 14, caps: false });
  b.mat('terrazzo', PORPHYRY).cylinder(0.215, COLUMN - 0.38, { y: 0.38, top: 0.19, segments: 16, caps: false });
  b.mat('marble', MARBLE).lathe([[0.19, COLUMN], [0.23, COLUMN + 0.06], [0.22, COLUMN + 0.12], [0.34, COLUMN + 0.42], [0.36, COLUMN + 0.46]], { segments: 12, caps: false }).box(0.66, 0.14, 0.66, { y: COLUMN + 0.46 });
}

export default {
  build(b) {
    const eight = Math.PI / 2 + Math.PI / 8, corner = RING / Math.cos(Math.PI / 8), far = b.lod === 2;
    b.mat('marble', MARBLE).extrude(polygonOutline(8, 4.62), 0.22).extrude(polygonOutline(8, 3.72), FLOOR - 0.22, {});
    b.at(0, FLOOR - 0.2, 0, () => b.mat('marble').extrude(polygonOutline(8, 3.86), 0.2));
    b.ring(8, 3.72, (_, i) => { if (i && !far) b.at(0, 0.22, 0, () => basinSide(b)); });
    // Eight steps lead up from the south, between two low walls.
    b.at(0, 0, -3.72 - 8 * 0.3, () => b.mat('marble').solid(() => b.stairs(2, FLOOR / 8, 0.3, 8)));
    for (const s of [1, -1]) b.mat('marble', MARBLE).box(0.3, 0.9, 2.3, { x: s * 1.15, z: -4.85 }).box(0.42, 0.1, 2.4, { x: s * 1.15, y: 0.9, z: -4.85 });

    b.at(0, FLOOR, 0, () => {
      if (far) b.mat('terrazzo', PORPHYRY).ring(8, corner, () => b.box(0.4, COLUMN + 0.6, 0.4), { start: eight });
      else b.instances(Array.from({ length: 8 }, (_, i) => { const a = eight + (i * Math.PI) / 4; return { x: corner * Math.cos(a), z: -corner * Math.sin(a), ry: a - Math.PI / 2 }; }), column);
    });
    // Marble parapets between the columns, open at the stairs, and the round well in the middle.
    if (!far) b.mat('marble', MARBLE).ring(8, RING, (_, i) => { if (i) b.at(0, FLOOR, 0, () => { b.box(SIDE - 0.5, 0.62, 0.14).box(SIDE - 0.4, 0.09, 0.26, { y: 0.62 }); if (b.detail) row(b, 5, 0.4, () => b.at({ y: 0.32, z: -0.075, rx: Math.PI / 2 }, () => b.torus(0.13, 0.02, { segments: 10 }))); }); });
    b.mat('marble').at(0, FLOOR, 0, () => b.lathe([[0.95, 0], [0.95, 0.12], [0.8, 0.2], [0.8, 0.75], [0.92, 0.85], [0.92, 0.95], [0.6, 0.95], [0.6, 0.7]], { segments: 20, caps: false }).mat('brass').dome(0.62, { y: 0.9, rise: 0.3, segments: 14 }));

    // Round arches, carved band, cornice.
    b.ring(8, RING, (_, i) => b.at(0, SPRING, 0, () => {
      const w = SIDE - 0.62;
      b.mat('marble', MARBLE).arch(w, w / 2, 0.5, { shape: 'round', pier: 0.33, top: 0.42 });
      if (!b.detail) return;
      b.mat('marble', '#cfc6b3').arch(w + 0.02, w / 2 + 0.01, 0.06, { shape: 'round', pier: 0.12, top: 0.12, z: -0.27 });
      b.mat(i % 2 ? 'gold' : 'terrazzo', i % 2 ? '#caa64a' : '#3e5a50').at({ y: w / 2 + 0.14, z: -0.27, rx: -Math.PI / 2 }, () => b.cylinder(0.12, 0.04, { segments: 12 }));
      for (const s of [1, -1]) b.at({ x: s * (w / 2 - 0.08), y: w / 2 - 0.02, z: -0.26, rx: -Math.PI / 2 }, () => b.cylinder(0.16, 0.03, { segments: 12 }));
    }));
    const top = SPRING + (SIDE - 0.62) / 2 + 0.42;
    b.mat('marble', '#efe9dc').at(0, top, 0, () => b.extrude(polygonOutline(8, 3.72), 0.12).at(0, 0.12, 0, () => b.extrude(polygonOutline(8, 3.95), 0.2)));
    if (b.detail) b.mat('marble', '#d7cfbf').ring(8, 3.72, () => row(b, 9, 0.33, () => b.box(0.13, 0.13, 0.14, { y: top - 0.12, z: 0 })));

    // Copper dome with ribs, mosaic below it.
    b.at(0, top + 0.32, 0, () => {
      ringLoft(b.mat('copper-green', '#7d998a'), 8, [{ r: 4.08, y: 0 }, { r: 3.78, y: 0.28 }, { r: 3.55, y: 0.75 }, { r: 3.07, y: 1.3 }, { r: 2.27, y: 1.8 }, { r: 1.23, y: 2.12 }, { r: 0.3, y: 2.25 }], { cap: true });
      if (b.detail) b.mat('copper-green', '#5f7a6d').ring(8, 0, () => b.tube([[0, 0.05, -4.05], [0, 0.32, -3.75], [0, 0.8, -3.52], [0, 1.36, -3.04], [0, 1.86, -2.24], [0, 2.18, -1.2], [0, 2.3, -0.3]], 0.05, { segments: 5 }), { start: eight });
      b.mat('gold').lathe([[0.3, 2.2], [0.12, 2.36], [0.2, 2.5], [0.06, 2.66], [0.1, 2.76], [0, 3]], { segments: 10, caps: false });
    });
    // Inside of the dome, drawn from the top down so that it is seen from below.
    if (!far) b.mat('gold', '#d9b659').lathe([[0, 2], [1.3, 1.75], [2.3, 1.1], [2.95, 0.3], [3.15, -0.35]], { y: top, segments: 24, caps: false }).mat('mosaic', '#3f6a78').lathe([[2.96, 0.32], [3.1, -0.1]], { y: top - 0.02, segments: 24, caps: false });

    b.collideCylinder(3.8, FLOOR);
    b.ring(8, corner, () => b.collideBox(0.6, 3.6, 0.6, { y: FLOOR }), { start: eight }).ring(8, RING, (_, i) => { if (i) b.collideBox(SIDE, 0.7, 0.2, { y: FLOOR }); });
    b.collideBox(8, 1.4, 1.2, { y: top });
    b.light([0, top - 0.6, 0], { color: '#ffd28a', intensity: 160, range: 11, when: 'night' });
    b.anchor('stage.1', [0, FLOOR, -1.8], 0).anchor('photo.1', [0, 0, -11], Math.PI).anchor('queue.1', [-3.9, 0, -3.9], -0.75 * Math.PI);
  },
} satisfies LandmarkBuilder;
