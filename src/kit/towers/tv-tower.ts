import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { aviationLight } from './roof.ts';
import { belt, patch, Sheet, Shell, upright } from './shell.ts';

export interface TvTowerSpec {
  /** Height of the concrete body and of the steel mast above it. */
  body?: number;
  mast?: number;
  /** Colour of the light lines at night. */
  light?: string;
  /** Heights of observation and restaurant decks as shares of the body. */
  decks?: readonly number[];
}

/** Height share → half width across the front and depth: broad foot, slim stem, the bud with the decks, neck of the mast. */
const BODY: ReadonlyArray<readonly [t: number, w: number, d: number]> = [
  [0, 19, 15], [0.04, 15, 12], [0.12, 11.5, 9.5], [0.3, 9, 8], [0.48, 9.2, 8.2], [0.58, 11.5, 10], [0.68, 17.5, 14.5], [0.76, 21, 17], [0.83, 20.5, 16.5], [0.91, 15.5, 12.5], [0.97, 9.5, 8.5], [1, 7, 6.5],
];

/** Telecommunication tower of the Çamlıca type, 369 m: white ribs that flow from the foot into a tulip bud with lookout decks, and a slim steel mast. */
export function tvTower(b: ModelBuilderApi, o: TvTowerSpec = {}): void {
  const { body = 201, mast = 168, light = '#e84a5f', decks = [0.735, 0.76, 0.87, 0.892] } = o, seg = [24, 16, 10][b.lod]!, rows = [48, 24, 12][b.lod]!;
  const width = (t: number, k: 1 | 2): number => {
    let i = 0;
    while (i < BODY.length - 2 && t > BODY[i + 1]![0]) i++;
    const [p, q] = [BODY[i]!, BODY[i + 1]!], [before, after] = [BODY[Math.max(0, i - 1)]!, BODY[Math.min(BODY.length - 1, i + 2)]!];
    const u = Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))), h = q[0] - p[0];
    // Cubic through the points, slopes from the neighbours.
    const m0 = ((q[k] - before[k]) / (q[0] - before[0])) * h, m1 = ((after[k] - p[k]) / (after[0] - p[0])) * h;
    return (2 * u ** 3 - 3 * u ** 2 + 1) * p[k] + (u ** 3 - 2 * u ** 2 + u) * m0 + (3 * u ** 2 - 2 * u ** 3) * q[k] + (u ** 3 - u ** 2) * m1;
  };
  const ring = (y: number): Vec2[] => {
    const t = Math.min(1, Math.max(0, y / body)), [rx, rz] = [width(t, 1), width(t, 2)], turn = t * 0.7;
    return Array.from({ length: seg }, (_, i) => {
      const a = -(i / seg) * Math.PI * 2 - Math.PI / 2, [x, z] = [rx * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.85, rz * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.85];
      return [x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)];
    });
  };
  const s = new Shell(ring, 0, false), f = s.faces[0]!, dy = body / rows, step = f.length / seg;
  const glass = new Sheet(), white = new Sheet(), deck = new Sheet(), glow = new Sheet();
  const slots = [0, 0.5].map((q) => Math.round(q * seg));
  for (let r = 0; r < rows; r++) {
    const [y0, y1] = [r * dy, (r + 1) * dy], t = (r + 0.5) / rows, lookout = decks.some((q) => Math.abs(t - q) < 0.6 / rows), bud = t > 0.62 && t < 0.95;
    for (let i = 0; i < seg; i++) {
      const [s0, s1] = [f.reach[i]!, f.reach[i + 1]!];
      // Two tall glass slots with the panorama lifts run up the narrow sides.
      const slot = slots.includes(i) || slots.includes((i + 1) % seg);
      patch(lookout ? deck : slot || (bud && i % 2 === 0) ? glass : white, s, f, s0, s1, y0, y1, 0, [i * 1.5 + 0.05, r * 3 + 0.8, i * 1.5 + 1.45, r * 3 + 2.9]);
    }
    // Ribs grow out of the stem and close over the bud.
    if (b.lod < 2) for (let i = 0; i < seg; i++) upright(white, s, f, (f.reach[i]! + step * 0.02) % f.length, 0.7, y0, y1, 0.35 + 0.9 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.45) / 0.55))));
    if (lookout && b.lod < 2) belt(white, s, f, y0 - 0.2, 0.5, 1.3);
    if (b.lod < 2) for (let i = 0; i < seg; i += 4) upright(glow, s, f, (f.reach[i]! + step * 0.02) % f.length, 0.16, y0, y1, 0.42 + 0.9 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.45) / 0.55))));
  }
  b.mat('metal-painted', '#eceeec');
  white.draw(b);
  b.mat('curtain-wall', '#3f5a6b');
  glass.draw(b);
  b.mat('glass-lit', '#ffd9a0');
  deck.draw(b);
  b.mat('lamp', light);
  glow.draw(b);
  b.mat('metal-painted', '#eceeec').polygon(s.ring(body).map(([x, z]): Vec3 => [x, body, z]));

  // Mast: four thinner and thinner drums, the lowest one square and clad.
  b.at(0, body, 0, () => {
    const parts = [[5.2, 0.17], [3.7, 0.25], [2.2, 0.25], [1.1, 0.2], [0.35, 0.13]] as const;
    let y = 0;
    parts.forEach(([r, share], i) => {
      const h = mast * share;
      b.mat('metal-painted', i === 4 ? '#c8202a' : '#eef0ef').cylinder(r, h, { y, top: r * 0.86, segments: i < 2 ? 12 : 8 });
      if (b.lod < 2 && i < 4) {
        b.mat('steel').cylinder(r + 1, 0.25, { y: y + h - 0.3, segments: 12 });
        b.mat('lamp', light).cylinder(r + 0.15, 0.5, { y: y + h * 0.5, segments: 12 });
      }
      if (b.detail && i > 0 && i < 4) for (const at of [0.25, 0.7]) b.mat('white').at(0, y + h * at, 0, () => b.ring(4, r + 0.35, () => b.box(0.5, 4, 0.25)));
      y += h;
      if (i % 2 === 0) b.at(r * 0.8, y, 0, () => aviationLight(b));
    });
    b.at(0, y, 0, () => aviationLight(b));
  });

  // Entrance building that spirals out of the foot.
  b.mat('metal-painted', '#eceeec').cylinder(34, 0.9, { y: 7.2, segments: 32 });
  b.mat('glass-lit', '#ffdfae').cylinder(31, 7.2, { segments: 32, caps: false });
  if (b.lod < 2) b.mat('metal-painted', '#4a5257').ring(48, 31.05, () => b.box(0.15, 7.2, 0.15)).mat('lamp', light).cylinder(34.05, 0.2, { y: 7.5, segments: 32, caps: false });
  b.collideCylinder(31, 8).collideCylinder(12, body).anchor('door.main', [0, 0, -33]).light([0, 5, -36], { color: '#ffe3b8', intensity: 300, range: 26, when: 'night' });
}
