import type { ModelBuilderApi } from '@contracts';
import { textWidth } from '../model/index.ts';
import { many, sides, spread } from './shore.ts';

export interface CruiseTerminalOptions {
  name?: string;
  w?: number;
  d?: number;
  floors?: number;
  color?: string;
  fins?: string;
  /** Boarding bridges at the sea side. */
  bridges?: number;
}

/** Cruise terminal of the new Karaköy shore: long low hall of glass behind bronze fins, stone base, roof terrace with planting, boarding bridges. The ships lie at -Z, the city at +Z. */
export function cruiseTerminal(b: ModelBuilderApi, o: CruiseTerminalOptions = {}): void {
  const { name = 'İSTANBUL', w = 84, d = 22, floors = 2, color = '#d8cfbd', fins = '#8a6a45', bridges = 2 } = o, f = 4.6, h = f * floors + 0.6;
  b.collideBox(w, h, d);
  b.mat('curtain-wall', '#5f7d8c').box(w - 1.2, h - 0.6, d - 1.2, { skip: 'tb' }).mat('travertine', color).box(w, 0.6, d, { y: h - 0.6 }).mat('roof-felt').box(w - 0.8, 0.05, d - 0.8, { y: h, skip: 'b' });
  for (let i = 1; i < floors; i++) b.mat('travertine', color).box(w - 0.4, 0.5, d - 0.4, { y: i * f });
  b.at(w * 0.2, h, 1.5, (c) => c.mat('curtain-wall', '#5f7d8c').box(w * 0.34, 3.4, d * 0.5).mat('travertine', color).box(w * 0.36, 0.4, d * 0.58, { y: 3.4 }));
  if (b.lod === 2) return;
  sides(b, w, d, (c, l, side) => {
    const step = b.detail ? 1.15 : 3, n = Math.round((l - 1) / step), entry = side === 1 ? 6 : 0;
    many(c, spread(n, (l - 0.6) / (n - 1)).filter((x) => Math.abs(x) > entry).map((x) => ({ x, z: 0.3 })), (e) => e.mat('metal-painted', fins).box(0.09, h - 0.6, 0.55, { skip: 'tb' }));
    c.mat('limestone-smooth', '#bdb3a0').box(l - 0.6, 0.45, 0.7, { z: 0.35 });
    c.mat('glass').box(l - 0.6, 1.05, 0.03, { y: h, z: 0.35, skip: 'b' }).mat('steel').box(l - 0.6, 0.05, 0.06, { y: h + 1.05, z: 0.35 });
    if (side !== 1) return;
    // Street entrance under a flat canopy.
    c.mat('glass-lit', '#ffe2b4').box(11.4, 3.1, 0.1, { z: 0.55 }).mat('travertine', color).box(16, 0.4, 6, { y: 3.8, z: -2.6 }).mat('metal-painted', fins).box(16.1, 0.1, 6.1, { y: 3.72, z: -2.6 });
    for (const x of [-7.4, 7.4]) c.mat('metal-painted', '#2d3032').cylinder(0.14, 3.75, { x, z: -5, segments: 12 }).collideCylinder(0.14, 3.7, { x, z: -5 });
    if (b.detail) for (const x of spread(6, 2.3)) c.mat('metal-painted', '#2d3032').box(0.07, 3.1, 0.12, { x: x - 1.15, z: 0.5 }).mat('lamp').cylinder(0.12, 0.03, { x, y: 3.69, z: -2.6, segments: 10 });
    c.mat('led-white', '#fff4dd').at(0, 4.3, -5.4, (e) => { e.mat('led-white', '#fff4dd').text(name, 1.3, { depth: 0.14, align: 'center' }).mat('metal-painted', fins).box(textWidth(name, 1.3) + 0.4, 0.12, 0.2, { y: -0.12, z: 0.08 }); });
    c.light([0, 3.2, -3], { color: '#ffdcae', intensity: 220, range: 18, when: 'night' }).anchor('door.main', [0, 0, -1.2]);
  });
  // Roof garden.
  const beds = spread(Math.floor(w / 9), 9).filter((x) => x < w * 0.02 || x > w * 0.38);
  for (const x of beds) { b.mat('travertine', color).box(6, 0.5, 1.8, { x, y: h, z: -d / 2 + 3 }).mat('hedge', '#5f7f46').box(5.7, 0.6, 1.5, { x, y: h + 0.45, z: -d / 2 + 3, round: 0.2 }); if (b.detail) for (const s of spread(4, 1.4)) b.mat('leaves', '#6b8a48').at(x + s, h + 0.7, -d / 2 + 3, (c) => c.card(1.3, 1.1, { cross: 3, soft: 0.8 })); }
  for (const x of spread(4, w / 4)) b.light([x, 4, -d / 2 - 1.5], { color: '#ffdcae', intensity: 120, range: 14, when: 'night' });
  for (const [i, x] of spread(bridges, w / (bridges + 0.6)).entries()) b.at(x, 0, -d / 2, (c) => boardingBridge(c, { name: `bridge.${i + 1}`, h: f + 0.5 }));
}

/** Passenger bridge to a ship: glazed tube on a wheeled tower, the outer part moves out as node `name`. Starts at z = 0, floor at `h`, out to -Z. */
export function boardingBridge(b: ModelBuilderApi, o: { h?: number; length?: number; name?: string } = {}): void {
  const { h = 5, length = 11, name = 'bridge' } = o;
  const tube = (c: ModelBuilderApi, l: number, w: number): void => {
    c.mat('metal-painted', '#e9ebea').box(w, 0.25, l, { z: -l / 2 }).box(w, 0.2, l, { y: 2.55, z: -l / 2 }).mat('glass').box(w - 0.06, 2.3, l, { y: 0.25, z: -l / 2, skip: 'tbfk' });
    if (b.lod === 0) for (let z = 0; z <= l + 0.01; z += l / Math.round(l / 1.6)) c.mat('metal-painted', '#8a6a45').box(w + 0.06, 2.6, 0.08, { z: -z, y: 0.05, skip: 'tb' }).mat('glass');
  };
  b.at(0, h, 0, (c) => tube(c, length * 0.6, 2.6));
  if (b.lod < 2) b.node(name, [0, h + 0.12, -length * 0.55], (c) => { tube(c, length * 0.5, 2.2); c.mat('rubber').box(2.6, 2.7, 0.5, { y: -0.05, z: -length * 0.5 - 0.2 }).mat('black').box(1.7, 2.1, 0.02, { y: 0.25, z: -length * 0.5 - 0.46 }); });
  for (const x of [-1.5, 1.5]) { b.collideBox(0.5, h, 0.6, { x, z: -length * 0.5 }).mat('metal-painted', '#5d666b').box(0.35, h - 0.6, 0.45, { x, y: 0.6, z: -length * 0.5 }); if (b.lod < 2) b.mat('rubber').at({ x: x - 0.17, y: 0.4, z: -length * 0.5, rz: -Math.PI / 2 }, (c) => c.cylinder(0.4, 0.34, { segments: b.detail ? 16 : 6 })); }
}
