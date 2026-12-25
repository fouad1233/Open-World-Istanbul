import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * The old Bomonti brewery (1890s), today a yard full of tables and concerts: brick halls on three sides,
 * a tall round chimney, a stage and strings of lamps. Origin in the middle of the yard block (43 x 72 m),
 * −Z is the open side on the street.
 */
function hall(b: ModelBuilderApi, length: number, depth: number, floors: number): void {
  const h = floors * 4.6, bays = Math.floor(length / 3.6);
  b.mat('brick', '#a9553d').box(length, h, depth).collideBox(length, h, depth);
  b.mat('limestone', '#cdbfa8').box(length + 0.3, 0.7, depth + 0.3).box(length + 0.4, 0.35, depth + 0.4, { y: h - 0.35 });
  b.at(0, h, 0, () => b.mat('roof-tile-marseille').roof('gable', length, depth, 3, { overhang: 0.4 }));
  if (b.lod === 2) return;
  for (const [z, ry] of [[-depth / 2, 0], [depth / 2, Math.PI]] as const) b.at({ z, ry }, () => {
    for (let i = 0; i <= bays; i++) b.mat('brick', '#8f4532').box(0.5, h, 0.28, { x: -length / 2 + (i * length) / bays });
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
      const x = -length / 2 + ((i + 0.5) * length) / bays, y = 0.9 + f * 4.6;
      b.window(1.7, 2.8, { x, y, z: -0.02 });
      if (b.detail) b.mat('limestone', '#cdbfa8').box(2.1, 0.3, 0.22, { x, y: y + 2.85, z: -0.06 });
    }
  });
}

export default {
  build(b) {
    b.mat('cobble').box(19, 0.12, 54, { z: -8 });
    b.at({ z: 28 }, () => hall(b, 43, 15, 3));
    b.at({ x: -15.5, z: -7.5, ry: Math.PI / 2 }, () => hall(b, 55, 11, 2));
    b.at({ x: 15.5, z: -7.5, ry: Math.PI / 2 }, () => hall(b, 55, 11, 2));
    // The chimney.
    b.mat('brick', '#9a4a34').box(4, 4, 4, { x: 8, z: 17 }).cylinder(1.8, 32, { top: 1.15, segments: 16, x: 8, y: 4, z: 17 });
    for (const y of [12, 24, 34.5]) b.mat('iron-black').cylinder(y > 30 ? 1.4 : 1.75 - y * 0.012, 0.35, { segments: 16, x: 8, y, z: 17 });
    b.mat('brick', '#7d3a2a').cylinder(1.45, 1.4, { segments: 16, x: 8, y: 35.6, z: 17 });
    b.collideBox(4, 36, 4, { x: 8, z: 17 });
    // Stage under the back hall.
    b.mat('wood-painted', '#4a3020').box(11, 0.9, 5, { x: -3, z: 17.8 }).collideBox(11, 0.9, 5, { x: -3, z: 17.8 });
    b.sign('BOMONTİ AVLU · CANLI MÜZİK', 9, 1, { x: -3, y: 4.6, z: 20.35, background: '#1c2430', color: '#ffcf6b', glow: 1 });
    for (const x of [-6, 0]) b.mat('iron-black').box(1, 2.2, 0.8, { x, y: 0.9, z: 19 });
    // Strings of bulbs across the yard, barrels and high tables.
    for (let z = -30; z <= 14; z += 7) {
      b.mat('iron-black').cable([-9.8, 6, z], [9.8, 6, z], 0.7, 0.02);
      if (b.detail) for (let x = -8; x <= 8; x += 2) b.mat('paint', '#ffe2a0').sphere(0.11, { x, y: 5.3 + 0.7 * (x / 9.8) ** 2 - 0.05, z });
    }
    for (const [x, z] of [[-6, -26], [5, -20], [-4, -12], [6, -5], [-6, 2], [3, 8], [-2, -30]] as const) {
      b.mat('wood-painted', '#6b4225').cylinder(0.42, 1.05, { segments: 10, x, z }).cylinder(0.62, 0.07, { segments: 14, x, y: 1.05, z });
      b.collideBox(1, 1.1, 1, { x, z });
    }
    b.sign('1890 · BİRA FABRİKASI', 6, 0.8, { x: -15.5, y: 7.6, z: -35.2, background: '#e9dcc0', color: '#5a2a1c' });
    for (const z of [-24, -8, 8]) b.light([0, 5, z], { color: '#ffc66e', intensity: 130, range: 18, when: 'night' });
    b.anchor('stage.1', [-3, 0.9, 17], 0).anchor('photo.1', [0, 0, -44], Math.PI).anchor('lean.1', [-9.6, 0, -18], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
