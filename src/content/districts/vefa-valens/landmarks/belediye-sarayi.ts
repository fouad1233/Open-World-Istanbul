import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * City Hall at Saraçhane (Nevzat Erol, 1953-1960): the modernist slab of the metropolitan municipality on pilotis, a grid of
 * glass and concrete fins. Plan from the map footprint (w532967780): a long bar at the back and a deep block towards -Z (north-east).
 */
const FLOOR = 3.1, BASE = 3.8, FLOORS = 4, TOP = BASE + FLOORS * FLOOR;

function slab(b: ModelBuilderApi, x0: number, x1: number, z0: number, z1: number): void {
  const w = x1 - x0, d = z1 - z0;
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, () => {
    b.mat('glass-dark').box(w - 5, BASE, d - 5);
    b.collideBox(w - 5, BASE, d - 5);
    b.mat('concrete', '#d9d4c8');
    if (b.lod < 2) for (let x = -w / 2 + 1; x <= w / 2 - 0.9; x += (w - 2) / Math.max(1, Math.round(w / 7))) for (const z of [-d / 2 + 0.8, d / 2 - 0.8]) b.cylinder(0.45, BASE, { x, z, segments: 8 });
    b.mat('glass', '#5f7885').box(w - 0.5, FLOORS * FLOOR, d - 0.5, { y: BASE });
    for (let f = 0; f <= FLOORS; f++) b.mat('concrete', '#e4dfd2').box(w + 0.3, f === 0 || f === FLOORS ? 0.8 : 0.5, d + 0.3, { y: BASE + f * FLOOR - 0.35 });
    b.collideBox(w, FLOORS * FLOOR, d, { y: BASE });
    if (b.lod < 2) {
      const step = b.detail ? 1.8 : 5.4, high = FLOORS * FLOOR;
      for (let x = -w / 2; x <= w / 2; x += step) for (const z of [-d / 2 - 0.12, d / 2 + 0.12]) b.mat('concrete', '#e4dfd2').box(0.16, high, 0.45, { x, y: BASE, z, skip: 'b' });
      for (let z = -d / 2; z <= d / 2; z += step) for (const x of [-w / 2 - 0.12, w / 2 + 0.12]) b.mat('concrete', '#e4dfd2').box(0.45, high, 0.16, { x, y: BASE, z, skip: 'b' });
    }
    b.mat('concrete', '#cfc9bb').box(w * 0.4, 1.4, d * 0.5, { y: TOP + 0.3 });
  });
}

export default {
  build(b) {
    slab(b, -78, 39, 21, 39);
    slab(b, -7.5, 33, -60, 20.5);
    b.sign('İSTANBUL BÜYÜKŞEHİR BELEDİYESİ', 30, 1.6, { x: 12.8, y: TOP - 2.2, z: -60.6, background: '#e4dfd2', color: '#1d3f63' });
    b.sign('BAŞKANLIK', 7, 0.9, { x: 12.8, y: 2.7, z: -58, background: '#1d3f63', color: '#ffffff', glow: 0.4 });
    if (b.lod < 2) for (const x of [2, 12.8, 23.6]) {
      b.mat('steel', '#d8d8d8').cylinder(0.08, 9, { x, z: -66, segments: 6 });
      b.mat('plaster', '#d1202c').box(2.1, 1.4, 0.05, { x: x + 1.1, y: 7.4, z: -66 });
    }
    b.light([12.8, 3, -63], { color: '#ffe3b0', intensity: 120, range: 18, when: 'night' });
    b.anchor('photo.1', [-30, 0, -80], -Math.PI * 0.8).anchor('sit.1', [0, 0.45, -63], 0);
  },
} satisfies LandmarkBuilder;
