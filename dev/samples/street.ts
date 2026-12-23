import type { ModelBuilderApi, Vec2 } from '@contracts';

/** An Istanbul street corner that uses most materials at once: judge scale, repetition, rain, snow and night here. */
export default function street(b: ModelBuilderApi): void {
  ground(b);
  b.at(5.2, 0.16, 6, (h) => house(h, '#d9b27c', 'BAKKAL ŞÜKRÜ', '#1f5a3c'));
  b.at(-4.6, 0.16, 6, (h) => house(h, '#b9c4c0', 'ÇİĞ KÖFTECİ İĞDIR', '#a3231d'));
  b.at(-14, 0.16, 6.5, timber);
  b.at(15.5, 0.16, 7, office);
  b.at(-9.7, 0.16, -0.4, tree);
  b.at({ x: 3.6, z: -3.4, ry: -Math.PI / 2 }, car);
  b.at(10.6, 0.16, 0, lamp);
  copies(b);
}

/** One geometry, many copies: every hut must light its own windows and every bush must sway and cast its own shadow. */
function copies(b: ModelBuilderApi): void {
  b.instances(Array.from({ length: 14 }, (_, i) => ({ x: -5.5 + i * 1.5, y: 0.16, z: -0.8 })), (p) => p.mat('iron-black').cylinder(0.055, 0.8, { segments: 12 }).sphere(0.075, { y: 0.84 }));
  b.instances([-20, -17, -14, 13, 16, 19].map((x) => ({ x, y: 0.14, z: -17, ry: Math.PI })), (h) => {
    h.mat('metal-painted', '#2f5d50').box(2, 2.4, 1.6, { skip: 'f', z: 0.02 }).wall(2, 2.4, 0.08, [{ x: 0.55, y: 0.9, w: 0.7, h: 1 }, { x: 1.45, y: 0.9, w: 0.7, h: 1 }]);
    h.mat('corrugated').box(2.3, 0.08, 1.9, { y: 2.4 });
    h.mat('leaves-ivy').at(1.5, 0, -0.2, (g) => g.ring(6, 0.18, (q) => q.quad([0.5, 0, 0], [-0.5, 0, 0], [-0.5, 1.1, 0], [0.5, 1.1, 0])));
  });
}

function ground(b: ModelBuilderApi): void {
  b.mat('asphalt').box(46, 0.1, 8, { z: -5.2, y: -0.1 });
  b.mat('asphalt-worn').box(46, 0.1, 5, { z: -11.7, y: -0.1 });
  b.mat('line-white').repeat(9, [5, 0, 0], (l) => l.box(2.4, 0.012, 0.14, { x: -20, z: -5.4, skip: 'b' }));
  b.mat('kerb').box(46, 0.16, 0.25, { z: -1.1, bevel: 0.02 });
  b.mat('paving-interlock').box(26, 0.16, 5, { x: 10, z: 1.5 });
  b.mat('paving-slab').box(20, 0.16, 5, { x: -13, z: 1.5 });
  b.mat('cobble').box(46, 0.12, 6, { z: -17 });
  b.mat('grass').box(10, 0.14, 6, { x: -18, z: -17.2, y: 0.02 });
  b.mat('plaza-stone').box(12, 0.14, 6, { x: 17, z: -17.2, y: 0.02 });
}

function house(b: ModelBuilderApi, color: string, name: string, awning: string): void {
  const [w, floors] = [9, 4];
  b.mat('granite').box(w, 0.5, 0.1, { z: -0.04 });
  b.mat('marble').wall(w, 3.4, 0.3, [{ x: 2.4, y: 0.5, w: 3.6, h: 2.3 }, { x: 5.9, y: 0.1, w: 1.1, h: 2.6 }, { x: 7.7, y: 0.6, w: 1.4, h: 2.2 }], { glass: 'glass-lit', frame: 'metal-painted' });
  b.sign(name, 5.4, 0.62, { x: 1.2, y: 2.95, z: -0.14, background: awning, color: '#fff6dc', glow: 1 });
  b.mat('canvas-awning', awning).at({ x: 1.2, y: 2.75, z: -0.65, rx: -0.42 }, (a) => a.box(5.4, 0.03, 1.4));
  for (let f = 0; f < floors - 1; f++) b.at(0, 3.4 + f * 3, f > 0 ? -0.0 : 0, (s) => {
    s.mat(f === 2 ? 'plaster-worn' : 'plaster', color).wall(w, 3, 0.3, [0, 1, 2, 3].map((i) => ({ x: 1.3 + i * 2.13, y: 0.9, w: 1.15, h: 1.6 })));
    s.mat('limestone-pale').box(w + 0.12, 0.14, 0.14, { z: -0.05, y: 2.86 });
    s.mat('iron-black').at(-2.1, 0.9, -0.28, (r) => r.repeat(9, [0.16, 0, 0], (q) => q.box(0.02, 0.8, 0.02)).box(1.45, 0.03, 0.05, { x: 0.65, y: 0.8 }));
  });
  b.mat('roof-tile').at(0, 3.4 + (floors - 1) * 3, 4, (r) => r.roof('hip', w, 8, 2.2, { overhang: 0.5 }));
  b.mat('plaster', color).box(w, 12.4, 7.6, { z: 4, skip: 'f' });
}

function timber(b: ModelBuilderApi): void {
  b.mat('ashlar-rough').box(7.6, 1.2, 7, { z: 3.5 });
  b.at(0, 1.2, 0, (s) => {
    s.mat('wood-painted', '#b7553f').wall(7.6, 6, 0.2, [0, 1, 2].flatMap((i) => [0, 1].map((k) => ({ x: 1.5 + i * 2.3, y: 0.8 + k * 3, w: 0.95, h: 1.7 }))), { frame: 'white' });
    s.mat('wood-weathered').box(7.6, 6, 7, { z: 3.6, skip: 'f' });
    s.mat('roof-tile-old').at(0, 6, 3.5, (r) => r.roof('hip', 7.6, 7, 1.9, { overhang: 0.7 }));
  });
}

function office(b: ModelBuilderApi): void {
  b.mat('curtain-wall').box(9, 18, 7, { z: 3.5 });
  b.mat('steel').box(9.2, 0.4, 7.2, { z: 3.5, y: 18 });
}

function lamp(b: ModelBuilderApi): void {
  b.mat('iron-black').cylinder(0.09, 4.6, { top: 0.05 }).cylinder(0.16, 0.5);
  b.at(0, 4.6, 0, (l) => l.mat('lamp').sphere(0.2)).light([0, 4.7, -0.3], { color: '#ffd9a0', intensity: 150, range: 18, when: 'night' });
}

function tree(b: ModelBuilderApi): void {
  b.mat('bark-plane').cylinder(0.28, 4.2, { top: 0.16 });
  b.mat('leaves-plane');
  for (let i = 0; i < 420; i++) {
    const [a, u, r] = [b.random(0, 6.283), b.random(-0.75, 1), 1 + b.random() * 1.3];
    const k = Math.sqrt(1 - u * u) * r;
    b.at({ x: k * Math.cos(a), y: 5.4 + u * r * 0.9, z: k * Math.sin(a), rx: b.random(-1.2, 1.2), ry: a }, (c) => c.quad([0.42, -0.42, 0], [-0.42, -0.42, 0], [-0.42, 0.42, 0], [0.42, 0.42, 0]));
  }
  b.mat('hedge').at(3.2, 0, -0.1, (h) => h.box(3, 0.8, 0.7, { bevel: 0.08 }));
  b.mat('grass-blades').at(-2.6, 0, 0, (g) => g.ring(7, 0.25, (q) => q.quad([0.3, 0, 0], [-0.3, 0, 0], [-0.3, 0.55, 0], [0.3, 0.55, 0])));
}

/** Not a real car, only its kinds of surface: painted curves, glass, chrome, rubber, lamps. */
function car(b: ModelBuilderApi): void {
  const section = (w: number, y0: number, y1: number): Vec2[] => Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2, p = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.45;
    return [p(Math.cos(a)) * w, (y0 + y1) / 2 + p(Math.sin(a)) * (y1 - y0) / 2];
  });
  b.mat('paint').loft([
    { z: -2.15, outline: section(0.68, 0.38, 0.62) }, { z: -1.95, outline: section(0.82, 0.26, 0.76) }, { z: -1, outline: section(0.88, 0.22, 0.92) },
    { z: 0.9, outline: section(0.9, 0.22, 0.98) }, { z: 1.9, outline: section(0.84, 0.28, 0.98) }, { z: 2.15, outline: section(0.72, 0.42, 0.86) },
  ]);
  b.mat('glass-dark').loft([{ z: -0.95, outline: section(0.74, 0.86, 0.95) }, { z: -0.25, outline: section(0.68, 0.86, 1.38) }, { z: 0.8, outline: section(0.68, 0.86, 1.4) }, { z: 1.6, outline: section(0.7, 0.9, 1.02) }]);
  b.mat('paint-2').at(0, 1.38, 0.28, (r) => r.box(1.1, 0.04, 1.1, { bevel: 0.015 }));
  for (const [x, z] of [[0.82, -1.35], [-0.82, -1.35], [0.82, 1.35], [-0.82, 1.35]] as const) b.at({ x, y: 0.33, z, rz: Math.PI / 2 }, (w) => {
    w.mat('rubber').cylinder(0.33, 0.2, { y: -0.1, segments: 32 }).mat('chrome').cylinder(0.2, 0.22, { y: -0.11, segments: 24 });
  });
  for (const x of [0.52, -0.52]) b.mat('headlight').box(0.32, 0.14, 0.1, { x, y: 0.52, z: -2.09 }).mat('taillight').box(0.3, 0.14, 0.08, { x, y: 0.64, z: 2.1 });
  b.sign('34 İST 1453', 0.52, 0.12, { y: 0.32, z: -2.18, font: 'plate', background: '#f4f4f0', color: '#101010', glow: 0 });
}
