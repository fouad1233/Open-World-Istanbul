import type { ModelBuilderApi, Vec3 } from '@contracts';
import { spread } from './shore.ts';

export type BuoyKind = 'port' | 'starboard' | 'north' | 'east' | 'south' | 'west' | 'safe' | 'special' | 'mooring' | 'swim';

const BUOYS: Record<Exclude<BuoyKind, 'mooring' | 'swim'>, { bands: string[]; mark: 'can' | 'cone' | 'ball' | 'cross' | 'up-up' | 'up-down' | 'down-down' | 'down-up'; led: string; light: string }> = {
  port: { bands: ['#c9281e'], mark: 'can', led: 'led-red', light: '#ff3524' }, starboard: { bands: ['#1c8a4a'], mark: 'cone', led: 'led-green', light: '#30ff80' },
  north: { bands: ['#e2b11c', '#17181a'], mark: 'up-up', led: 'led-white', light: '#ffffff' }, south: { bands: ['#17181a', '#e2b11c'], mark: 'down-down', led: 'led-white', light: '#ffffff' },
  east: { bands: ['#17181a', '#e2b11c', '#17181a'], mark: 'up-down', led: 'led-white', light: '#ffffff' }, west: { bands: ['#e2b11c', '#17181a', '#e2b11c'], mark: 'down-up', led: 'led-white', light: '#ffffff' },
  safe: { bands: ['#c9281e', '#f1f0ea'], mark: 'ball', led: 'led-white', light: '#ffffff' }, special: { bands: ['#e2b11c'], mark: 'cross', led: 'led-amber', light: '#ffb030' },
};

/** Navigation buoy of the strait (IALA region A: red to port), 5 m above the water, with top mark and light; `mooring` drum with a ring, `swim` orange ball. Floats at y = 0. */
export function buoy(b: ModelBuilderApi, o: { kind?: BuoyKind; number?: string; s?: number } = {}): void {
  const { kind = 'port', s = 1 } = o, n = b.detail ? 20 : b.lod === 1 ? 8 : 5;
  b.at({ s }, () => {
    if (kind === 'swim') { b.mat('plastic', '#f0641e').sphere(0.24, { y: -0.1, segments: n }); return; }
    if (kind === 'mooring') {
      b.collideCylinder(1.1, 1.3, { y: -0.5 }).mat('metal-painted', '#e2b11c').lathe([[0.9, -0.6], [1.1, -0.45], [1.1, 0.62], [0.95, 0.75], [0, 0.78]], { segments: n });
      if (b.lod < 2) b.mat('metal-painted', '#f1f0ea').cylinder(1.115, 0.3, { y: 0.05, segments: n, caps: false }).mat('rust').cylinder(0.12, 0.25, { y: 0.76, segments: 8 }).at({ y: 1.15, rz: Math.PI / 2 }, (c) => c.torus(0.24, 0.045, { y: 0, segments: 14 }));
      return;
    }
    const k = BUOYS[kind], h = 3;
    b.collideCylinder(1.25, 1.6, { y: -0.7 }).mat('metal-painted', k.bands[0]).lathe([[0.8, -0.8], [1.25, -0.45], [1.25, 0.35], [1.05, 0.62], [0.5, 0.75], [0, 0.75]], { segments: n });
    if (b.lod === 2) { b.box(0.9, h, 0.9, { y: 0.7, taper: 0.5 }); return; }
    if (b.detail) b.mat('dirt', '#3f4a2c').cylinder(1.262, 0.22, { y: -0.1, segments: n, caps: false }).mat('rubber').torus(1.25, 0.07, { y: 0.3, segments: n });
    // Lattice cage in the colours of the mark.
    k.bands.forEach((tint, i) => {
      const y0 = 0.7 + (h * i) / k.bands.length, y1 = 0.7 + (h * (i + 1)) / k.bands.length, q = (y: number): number => 0.62 - 0.36 * ((y - 0.7) / h);
      b.mat('metal-painted', tint);
      for (let a = 0; a < 4; a++) { const u = (a + 0.5) * Math.PI / 2, v = u + Math.PI / 2, p = (w: number, y: number): Vec3 => [Math.cos(w) * q(y) * 1.2, y, Math.sin(w) * q(y) * 1.2]; b.tube([p(u, y0), p(u, y1)], 0.045, { segments: b.detail ? 6 : 3 }); if (b.detail) b.tube([p(u, y0), p(v, y1)], 0.022, { segments: 4 }).tube([p(u, y1), p(v, y1)], 0.028, { segments: 4 }); }
      b.box(0.95 - 0.5 * ((y0 - 0.7) / h), (y1 - y0) * 0.72, 0.05, { y: y0 + (y1 - y0) * 0.1 }).box(0.05, (y1 - y0) * 0.72, 0.95 - 0.5 * ((y0 - 0.7) / h), { y: y0 + (y1 - y0) * 0.1 });
    });
    const y = h + 0.7;
    b.mat('metal-painted', '#2c3033').cylinder(0.3, 0.06, { y, segments: 10 }).mat(k.led).cylinder(0.12, 0.26, { y: y + 0.06, segments: 10 }).mat('steel').cylinder(0.02, 1.4, { x: 0.22, y, segments: 5 });
    b.mat('metal-painted', kind === 'port' || kind === 'starboard' || kind === 'special' ? k.bands[0] : kind === 'safe' ? '#c9281e' : '#17181a').at(0.22, y + 0.5, 0, (c) => {
      const cone = (at: number, up: boolean): void => void (up ? c.cone(0.24, 0.4, { y: at, segments: 10 }) : c.at({ y: at + 0.4, rx: Math.PI }, (e) => e.cone(0.24, 0.4, { segments: 10 })));
      if (k.mark === 'can') c.cylinder(0.2, 0.42, { segments: 12 });
      else if (k.mark === 'cone') cone(0, true);
      else if (k.mark === 'ball') c.sphere(0.24, { segments: 12 });
      else if (k.mark === 'cross') for (const r of [-1, 1]) c.at({ y: 0.3, rz: (r * Math.PI) / 4 }, (e) => e.box(0.1, 0.7, 0.1, { y: -0.35 }));
      else { const [top, low] = k.mark.split('-'); cone(0, low === 'up'); cone(0.5, top === 'up'); }
    });
    if (o.number && b.detail) for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.mat('white').at(0, 1.3, -0.04, (e) => e.text(o.number!, 0.42, { depth: 0.02, align: 'center' })));
    b.light([0, y + 0.25, 0], { color: k.light, intensity: 80, range: 18, when: 'night' });
  });
}

/** Line of small floats on a rope between two points: bathing place, regatta course, nets. */
export function floatLine(b: ModelBuilderApi, from: Vec3, to: Vec3, o: { step?: number; colors?: readonly string[] } = {}): void {
  const { step = 2, colors = ['#f0641e', '#f1f0ea'] } = o, l = Math.hypot(to[0] - from[0], to[2] - from[2]), n = Math.max(1, Math.round(l / step));
  if (b.lod === 2) return;
  if (b.detail) b.mat('fabric', '#d9c23a').tube([from, to], 0.012, { segments: 3 });
  for (let i = 0; i <= n; i++) { const t = i / n; b.mat('plastic', colors[i % colors.length]).sphere(0.13, { x: from[0] + (to[0] - from[0]) * t, y: from[1] - 0.08, z: from[2] + (to[2] - from[2]) * t, segments: b.detail ? 8 : 4 }); }
}

/** Traffic control tower of the strait: tapering concrete shaft with cable ladder, platforms with aerials, glazed cabin, red belts; the radar turns as node `radar`. */
export function radarTower(b: ModelBuilderApi, o: { h?: number; w?: number; radar?: string; hut?: boolean } = {}): void {
  const { h = 48, w = 4.6, radar = 'radar', hut = true } = o, top = w * 0.52, at = (y: number): number => w + (top - w) * (y / h);
  b.collideBox(w, h, w);
  const oct = (s: number): [number, number][] => { const c = s * 0.29, e = s / 2; return [[-e + c, -e], [e - c, -e], [e, -e + c], [e, e - c], [e - c, e], [-e + c, e], [-e, e - c], [-e, -e + c]]; };
  const belts = [0, 0.7, 0.76, 0.82, 0.88, 0.94, 1];
  for (let i = 1; i < belts.length; i++) { const [y0, y1] = [belts[i - 1]! * h, belts[i]! * h]; b.mat(i === 1 ? 'concrete' : 'metal-painted', i === 1 ? '#c6c3ba' : i % 2 ? '#f0efea' : '#c23324').extrude(oct(at(y0)), y1 - y0, { y: y0, taper: at(y1) / at(y0), caps: i === belts.length - 1 ? 'top' : 'none' }); }
  const deck = (y: number, r: number): void => {
    b.mat('metal-painted', '#d7dadb').extrude(oct(r * 2), 0.25, { y });
    if (b.lod === 2) return;
    b.mat('metal-painted', '#e9ebea').balustrade(oct(r * 2 - 0.2).reverse().map(([x, z]): Vec3 => [x, y + 0.25, z]), { closed: true, h: 1.1, step: 0.22 });
    if (b.detail) b.ring(8, at(y) / 2, (c) => c.mat('steel').tube([[0, y - 1.6, 0], [0, y, -(r - at(y) / 2) * 0.85]], 0.06, { segments: 5 }));
  };
  deck(h * 0.66, w * 0.75); deck(h * 0.86, w * 0.7);
  // Cabin and turning radar on the head.
  b.at(0, h, 0, (c) => {
    c.mat('metal-painted', '#eceeed').extrude(oct(w * 0.98), 0.4).extrude(oct(w * 0.86), 1, { y: 0.4 }).mat('window', '#5b7685').extrude(oct(w * 0.9), 1.3, { y: 1.4, taper: 1.08 }).mat('metal-painted', '#eceeed').extrude(oct(w * 1.08), 0.35, { y: 2.7 });
    if (b.lod < 2) c.mat('metal-painted', '#e9ebea').balustrade(oct(w).reverse().map(([x, z]): Vec3 => [x, 3.05, z]), { closed: true, h: 1.05, step: 0.24 });
    c.mat('metal-painted', '#d7dadb').cylinder(0.35, 1.5, { y: 3.05, top: 0.28, segments: b.detail ? 14 : 5 });
    c.node(radar, [0, 4.55, 0], (e) => { e.mat('metal-painted', '#f4f4f0').box(0.6, 0.4, 0.6); e.at({ y: 0.4 }, (f) => f.loft([-0.16, 0.16].map((z) => ({ z, outline: [[-3.2, 0.05], [3.2, 0.05], [3.3, 0.28], [3.2, 0.5], [-3.2, 0.5], [-3.3, 0.28]] as [number, number][] })), { smooth: false, capStart: true, capEnd: true })).mat('metal-painted', '#c23324').box(6.3, 0.09, 0.02, { y: 0.6, z: -0.17 }); });
    if (b.lod < 2) { c.mat('steel').cylinder(0.05, 5, { x: w * 0.4, y: 3, z: w * 0.3, top: 0.02, segments: 6 }).cylinder(0.04, 4, { x: -w * 0.42, y: 3, z: w * 0.2, top: 0.015, segments: 6 }); c.mat('led-red').sphere(0.14, { x: w * 0.4, y: 8, z: w * 0.3, segments: 8 }); }
    c.light([w * 0.4, 8, w * 0.3], { color: '#ff3020', intensity: 90, range: 25, when: 'night' });
  });
  if (b.lod < 2) {
    for (const [y, a] of [[0.7, 0.4], [0.72, 2.5], [0.9, 4.2], [0.9, 1.2]] as const) b.at({ ry: a, y: h * y }, (c) => c.at({ z: -at(h * y) / 2 - 0.5, rx: -Math.PI / 2 }, (e) => e.mat('metal-painted', '#eceeed').cylinder(0.75, 0.3, { segments: b.detail ? 16 : 6 }).cylinder(0.12, 0.5, { y: -0.4, segments: 6 })));
    for (const y of [0.66, 0.35]) for (const s of [-1, 1]) b.mat('led-red').sphere(0.13, { x: (s * at(h * y)) / 2 + s * 0.1, y: h * y - 0.3, segments: 8 });
    for (let i = 1; i < 7; i++) b.mat('window').box(0.7, 1.2, 0.05, { y: (i / 7) * h * 0.66, z: -at((i / 7) * h * 0.66) / 2 - 0.01 });
    if (b.detail) { b.mat('steel'); for (const x of [-0.25, 0.25]) b.tube([[x + 1, 2.5, w / 2 + 0.25], [x + 1, h * 0.66, at(h * 0.66) / 2 + 0.25]], 0.025, { segments: 4 }); for (let y = 2.6; y < h * 0.66; y += 0.6) b.box(0.5, 0.025, 0.025, { x: 1, y, z: at(y) / 2 + 0.25 }); }
  }
  if (!hut) return;
  b.at(w / 2 + 4, 0, 1, (c) => {
    c.collideBox(6, 3.2, 4.4).mat('plaster', '#e4ded0').box(6, 3.2, 4.4).mat('concrete').box(6.4, 0.25, 4.8, { y: 3.2 });
    if (b.lod === 2) return;
    for (const x of spread(2, 3.4)) c.at(x, 1.1, -2.2, (e) => e.window(1.2, 1.2, { surround: 0.08 }));
    c.at(0, 0, -2.2, (e) => e.door(1, 2.2, { style: 'glass' })).anchor('door.control', [0, 0, -3.2]);
  });
}
