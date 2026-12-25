import type { LandmarkBuilder, ModelBuilderApi, OpeningSpec } from '@contracts';

const L = 43, D = 16.8, FLOORS = [0, 5.4, 10.6] as const, TOP = 15.4;

/**
 * İş Bankası Museum: bank and post office building of 1892, seat of the bank from 1928, museum since 2007. Dressed stone, arched ground floor, balustrade on the roof.
 * Origin: middle of the footprint; −Z = Bankacılar Sokağı (north-east). Plan from the map; heights and rhythm of the windows estimated from photographs.
 */
export default {
  build(b) {
    if (b.lod === 2) {
      b.mat('limestone', '#d9cdb4').box(L, TOP + 1.3, D, { y: 0, skip: 'b' }).mat('roof-tile-old').at(0, TOP + 1.3, 0, () => b.roof('hip', L - 5, D - 5, 2, {}));
      return;
    }
    for (const [k, length, off, n] of [[0, L, D / 2, 13], [1, D, L / 2, 5], [2, L, D / 2, 13], [3, D, L / 2, 5]] as const) b.at({ x: -off * Math.sin(k * Math.PI / 2), z: -off * Math.cos(k * Math.PI / 2), ry: k * Math.PI / 2 }, () => front(b, length, n, k === 0));
    b.mat('ashlar-rough', '#a99f8b').box(L + 0.5, 2.6, D + 0.5, { y: -1.8, skip: 'b' });
    const rim = [[L / 2, -D / 2], [L / 2, D / 2], [-L / 2, D / 2], [-L / 2, -D / 2]] as const;
    for (const [y, s] of [[0.8, 0.5], [FLOORS[1] - 0.25, 0.8], [FLOORS[2] - 0.15, 0.5], [TOP - 0.5, 1.5]] as const) b.mat('limestone-pale').sweep([[0, 0], [0.22 * s, 0.06], [0.24 * s, 0.2 * s], [0.42 * s, 0.34 * s], [0.42 * s, 0.44 * s], [0, 0.5 * s]], rim.map(([x, z]) => [x, y, z]), { closed: true });
    b.mat('concrete', '#b9b2a4').box(L - 0.4, 0.1, D - 0.4, { y: TOP, skip: 'b' });
    b.mat('roof-tile-old').at(0, TOP, 0, () => b.roof('hip', L - 5, D - 5, 2.6, {}));
    if (b.detail) b.mat('limestone-pale').at(0, TOP + 0.2, 0, () => void b.balustrade(rim.map(([x, z]) => [x * 0.99, 0, z * 0.98]), { style: 'turned', h: 1, post: 4, step: 0.8, closed: true }));
    else b.mat('limestone-pale').box(L, 1.1, 0.3, { y: TOP, z: -D / 2 + 0.2 }).box(L, 1.1, 0.3, { y: TOP, z: D / 2 - 0.2 });
    b.collideBox(L, TOP, D);
    b.anchor('door.main', [0, 0, -D / 2 - 1.4]);
  },
} satisfies LandmarkBuilder;

function front(b: ModelBuilderApi, length: number, n: number, main: boolean): void {
  const step = length / n, mid = (n - 1) / 2, stone = '#dfd4bd';
  const row = (y: number, w: number, h: number, shape: 'round' | 'rect', hood?: 'flat'): OpeningSpec[] => Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * step, y, w, h, shape, window: { panes: [2, 3] as [number, number], surround: 0.14, hood } }));
  const ground = row(1.1, 1.75, 3.2, 'round');
  if (main) ground[mid] = { x: (mid + 0.5) * step, y: 0.15, w: 2.2, h: 4.2, shape: 'round', door: { style: 'panel', fanlight: 1 } };
  b.mat('ashlar-rough', '#d3c7ae').wall(length, FLOORS[1], 0.5, ground);
  b.mat('limestone', stone).at(0, FLOORS[1], 0, () => b.wall(length, FLOORS[2] - FLOORS[1], 0.5, row(1, 1.35, 2.9, 'rect', 'flat')));
  b.at(0, FLOORS[2], 0, () => b.wall(length, TOP - FLOORS[2], 0.5, row(0.9, 1.3, 2.5, 'round')));
  // Flat pilasters between the upper windows, stronger at the corners.
  for (let i = 0; i <= n; i++) if (b.detail || i % n === 0) {
    const edge = i % n === 0, x = Math.max(-length / 2 + 0.45, Math.min(length / 2 - 0.45, -length / 2 + i * step));
    b.mat('limestone-pale', stone).box(edge ? 0.9 : 0.42, TOP - FLOORS[1] - 0.6, 0.12, { x, y: FLOORS[1] + 0.3, z: -0.06, skip: 'k' });
  }
  if (!main) return;
  // Middle bay with balcony, attic and flag.
  b.mat('limestone-pale').box(step * 3, 1.9, 0.6, { y: TOP, z: 0.3 }).box(step * 3 + 0.5, 0.25, 0.8, { y: TOP + 1.9, z: 0.3 });
  b.box(3.4, 0.22, 1.2, { y: FLOORS[1], z: -0.6 });
  if (b.detail) { b.at(0, FLOORS[1] + 0.22, 0, () => void b.balustrade([[1.6, 0, 0], [1.6, 0, -1.1], [-1.6, 0, -1.1], [-1.6, 0, 0]], { style: 'turned', h: 0.95 })); b.box(0.3, 0.7, 0.8, { x: 1.4, y: FLOORS[1] - 0.7, z: -0.4 }).box(0.3, 0.7, 0.8, { x: -1.4, y: FLOORS[1] - 0.7, z: -0.4 }); }
  b.sign('İKTİSADİ BAĞIMSIZLIK MÜZESİ', 8.6, 0.6, { y: TOP + 0.65, z: -0.02, background: '#dfd4bd', color: '#4a4030' });
}
