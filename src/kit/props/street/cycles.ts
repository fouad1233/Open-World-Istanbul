import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { ANTHRACITE, GALVANISED, far, rod } from './shapes.ts';

/** Wheel in the plane x = 0, hub at the origin. */
function wheel(b: ModelBuilderApi, r: number, tyre: number, spokes: number): void {
  b.at({ rz: Math.PI / 2 }, (c) => {
    c.mat('rubber').torus(r - tyre, tyre, { segments: c.detail ? 16 : 7, y: -tyre });
    if (!c.detail) return;
    c.mat('steel').cylinder(0.03, 0.06, { y: -0.03, segments: 8 });
    if (spokes) c.ring(spokes, 0, (d) => d.box(0.005, 0.005, r - tyre * 2, { z: -(r - tyre * 2) / 2, y: -0.0025 }));
    else c.cylinder(r - tyre * 1.6, 0.03, { y: -0.015, segments: 14 });
  });
}

/** Shared electric scooter of an invented company, front to -Z, standing on its kickstand. */
export function sharedScooter(b: ModelBuilderApi, o: { color?: string; brand?: string; fallen?: boolean } = {}): void {
  const { color = '#19b28a', brand = 'fırt', fallen = false } = o;
  if (fallen) b.collideBox(1.15, 0.3, 1.2, { x: 0.45 }); else b.collideBox(0.5, 1.15, 1.2);
  if (far(b, 'plastic', color, fallen ? 1 : 0.15, fallen ? 0.15 : 0.3, 1.1)) return;
  b.at(fallen ? { y: 0.1, rz: -1.42 } : { rz: 0.06 }, (c) => {
    for (const z of [-0.45, 0.45]) c.at(0, 0.115, z, (d) => wheel(d, 0.115, 0.026, 0));
    c.mat('metal-painted', ANTHRACITE).box(0.16, 0.055, 0.66, { y: 0.13, z: 0.03, bevel: c.detail ? 0.012 : 0 }).mat('rubber').box(0.14, 0.006, 0.6, { y: 0.185, z: 0.03, skip: 'b' });
    c.mat('plastic', color).box(0.165, 0.035, 0.5, { y: 0.14, z: 0.03, skip: 'tb' });
    c.mat('metal-painted', ANTHRACITE); rod(c, [[0, 0.16, -0.3], [0, 0.3, -0.42]], 0.03); rod(c, [[0, 0.115, -0.45], [0, 0.3, -0.42], [0, 1.1, -0.32]], 0.028);
    c.mat('plastic', color); rod(c, [[0, 0.45, -0.4], [0, 0.95, -0.338]], 0.034);
    c.mat('rubber'); rod(c, [[0.24, 1.1, -0.3], [0, 1.11, -0.32], [-0.24, 1.1, -0.3]], 0.016);
    if (!c.detail) return;
    c.mat('plastic', '#1b1d1f').box(0.1, 0.04, 0.1, { y: 1.1, z: -0.32, bevel: 0.01 }).mat('headlight').box(0.05, 0.05, 0.02, { y: 1.0, z: -0.375 }).mat('taillight').box(0.06, 0.03, 0.015, { y: 0.27, z: 0.55 });
    c.mat('metal-painted', ANTHRACITE); rod(c, [[0, 0.17, 0.34], [0, 0.26, 0.4], [0, 0.26, 0.56]], 0.03, 5); rod(c, [[0, 0.14, 0.1], [0.11, 0.005, 0.12]], 0.009, 4);
    c.sign(brand, 0.3, 0.05, { x: 0.0835, y: 0.133, z: 0.03, ry: -Math.PI / 2, background: color, color: '#ffffff', glow: 0 }).sign(brand, 0.3, 0.05, { x: -0.0835, y: 0.133, z: 0.03, ry: Math.PI / 2, background: color, color: '#ffffff', glow: 0 });
  });
}

/** City bicycle, front to -Z, on its stand: basket, mudguards, optional shared-bike paint. */
export function cityBike(b: ModelBuilderApi, o: { color?: string; brand?: string; basket?: boolean } = {}): void {
  const { color = '#e07a1f', brand = '', basket = true } = o, r = 0.33;
  b.collideBox(0.5, 1.05, 1.7);
  if (far(b, 'metal-painted', color, 0.06, 0.7, 1.6, 0.1)) return;
  b.at({ rz: 0.09 }, (c) => {
    for (const z of [-0.53, 0.53]) c.at(0, r, z, (d) => wheel(d, r, 0.022, 8));
    const [crank, seat, head]: [Vec3, Vec3, Vec3] = [[0, 0.3, 0.1], [0, 0.72, 0.26], [0, 0.74, -0.36]];
    c.mat('metal-painted', color);
    rod(c, [head, crank], 0.022); rod(c, [crank, seat], 0.017); rod(c, [head, [0, 0.62, 0.22]], 0.016);
    for (const x of [-0.05, 0.05]) { rod(c, [[x, r, 0.53], [x * 0.7, 0.3, 0.12]], 0.009, 4); rod(c, [[x, r, 0.53], [x * 0.4, 0.68, 0.25]], 0.008, 4); rod(c, [[x, r, -0.53], [x, 0.66, -0.4]], 0.011, 4); }
    rod(c, [[0, 0.62, -0.38], [0, 0.98, -0.3]], 0.016);
    c.mat('steel'); rod(c, [seat, [0, 0.86, 0.31]], 0.012);
    c.mat('rubber').box(0.17, 0.06, 0.26, { y: 0.86, z: 0.33, round: 0.028, taper: [0.7, 0.9] });
    c.mat('steel'); rod(c, [[0.27, 0.99, -0.13], [0.2, 1.02, -0.27], [0, 0.98, -0.31], [-0.2, 1.02, -0.27], [-0.27, 0.99, -0.13]], 0.011);
    if (!c.detail) return;
    c.mat('rubber'); for (const x of [-0.27, 0.27]) rod(c, [[x, 0.99, -0.13], [x * 0.94, 1.0, -0.2]], 0.017, 6);
    c.mat('steel').at({ x: -0.045, y: 0.3, z: 0.1, rz: Math.PI / 2 }, (d) => d.cylinder(0.085, 0.008, { segments: 14 }));
    for (const s of [-1, 1]) { rod(c, [[s * 0.06, 0.3, 0.1], [s * 0.07, 0.3 + s * 0.12, 0.17 * s + 0.1 - 0.05 * s]], 0.009, 4); c.mat('rubber').box(0.09, 0.022, 0.07, { x: s * 0.12, y: 0.29 + s * 0.12, z: 0.1 + 0.12 * s }).mat('steel'); }
    c.mat('metal-painted', color);
    for (const z of [-0.53, 0.53]) for (let i = 0; i < 5; i++) { const a = (z < 0 ? 0.5 : 0.15) + i * 0.42; c.at({ y: r + (r + 0.02) * Math.sin(a), z: z + (r + 0.02) * Math.cos(a), rx: Math.PI / 2 - a }, (d) => d.box(0.05, 0.004, 0.155)); }
    if (basket) c.mat('steel').box(0.3, 0.012, 0.24, { y: 0.76, z: -0.56 }).lattice(0.32, 0.22, { y: 0.77, z: -0.69, step: 0.08, bar: 0.006, depth: 0.006, border: 0.012 }).lattice(0.32, 0.22, { y: 0.77, z: -0.44, step: 0.08, bar: 0.006, depth: 0.006, border: 0.012 }).mirrorX((d) => d.lattice(0.25, 0.22, { x: 0.155, y: 0.77, z: -0.565, ry: Math.PI / 2, step: 0.08, bar: 0.006, depth: 0.006, border: 0.012 }));
    rod(c.mat('steel'), [[0.03, 0.3, 0.14], [0.13, 0.005, 0.2]], 0.009, 4);
    if (brand) for (const s of [-1, 1]) c.at({ x: s * 0.024, y: 0.49, z: -0.14, ry: (-s * Math.PI) / 2 }, (d) => d.at({ rz: s * -0.76 }, (e) => e.sign(brand, 0.22, 0.05, { background: color, color: '#ffffff', glow: 0 })));
  });
}

/** Row of steel hoops to lock bicycles to; the bicycles stand along z. */
export function bikeStand(b: ModelBuilderApi, o: { hoops?: number; bikes?: number; step?: number } = {}): void {
  const { hoops = 4, bikes = 0, step = 0.75 } = o, w = (hoops - 1) * step;
  b.collideBox(w + 0.1, 0.8, 0.75);
  if (b.lod === 2) return void b.mat('steel').box(w, 0.04, 0.6, { y: 0.74 });
  b.mat('steel').repeat(hoops, [-step, 0, 0], (c) => c.at(w / 2, 0, 0, (d) => { rod(d, d.detail ? [[0, 0, -0.35], [0, 0.62, -0.35], [0, 0.76, -0.27], [0, 0.8, -0.15], [0, 0.8, 0.15], [0, 0.76, 0.27], [0, 0.62, 0.35], [0, 0, 0.35]] : [[0, 0, -0.35], [0, 0.8, -0.35], [0, 0.8, 0.35], [0, 0, 0.35]], 0.024); if (d.detail) for (const z of [-0.35, 0.35]) d.cylinder(0.05, 0.012, { z, segments: 8 }); }));
  const colors = ['#2b4a86', '#8f2f2b', '#1f2224', '#d8d4c8', '#3f7a5a'];
  for (let i = 0; i < bikes; i++) b.at({ x: w / 2 - i * step - 0.16, ry: i % 2 ? Math.PI : 0 }, (c) => cityBike(c, { color: colors[i % colors.length], basket: i % 2 === 0 }));
}

/** Docking station of the shared bicycles with its terminal and three bicycles. */
export function bikeDock(b: ModelBuilderApi, o: { docks?: number; bikes?: number; brand?: string; color?: string } = {}): void {
  const { docks = 5, bikes = 3, brand = 'pedalla', color = '#2f8f5b' } = o, w = docks * 0.72;
  b.collideBox(w, 0.1, 0.5, { z: -0.95 });
  b.mat('metal-painted', GALVANISED).box(w, 0.06, 0.46, { z: -0.95, skip: 'b' });
  for (let i = 0; i < docks; i++) {
    const x = w / 2 - 0.36 - i * 0.72;
    b.collideBox(0.2, 0.85, 0.2, { x, z: -0.95 });
    b.mat('metal-painted', color).box(0.14, 0.8, 0.16, { x, y: 0.04, z: -0.95, bevel: b.detail ? 0.03 : 0 });
    if (b.detail) b.mat(i < bikes ? 'led-red' : 'led-green').box(0.05, 0.012, 0.05, { x, y: 0.838, z: -0.95 });
    if (i < bikes) b.at(x, 0, 0, (c) => cityBike(c, { color, brand }));
  }
  b.at(w / 2 + 0.4, 0, -0.95, (c) => {
    c.collideBox(0.5, 1.9, 0.25);
    c.mat('metal-painted', color).box(0.46, 1.9, 0.2, { bevel: b.detail ? 0.03 : 0 });
    for (const ry of [0, Math.PI]) c.at({ ry }, (d) => d.sign(brand, 0.4, 0.2, { y: 1.62, z: -0.103, background: color, color: '#ffffff', font: 'display', glow: 0.8 }));
    c.light([0, 1.4, -0.5], { color: '#cfe6ff', intensity: 14, range: 4, when: 'night' });
    c.mat('led-blue', '#1b4f7a').box(0.26, 0.18, 0.01, { y: 1.22, z: -0.102 });
  });
}

export const CYCLES: PropSet = {
  'e-scooter': { about: 'shared electric scooter, 1.15 m', build: (b, { seed }) => sharedScooter(b, seed % 2 ? { color: '#e6c217', brand: 'zıp' } : {}), breaksAt: 2, mass: 22, tags: ['cycle'] },
  'e-scooter-fallen': { about: 'shared electric scooter lying on the pavement', build: (b) => sharedScooter(b, { fallen: true }), breaksAt: 2, mass: 22, tags: ['cycle', 'litter'] },
  bicycle: { about: 'city bicycle with a basket, 1.7 m', build: (b, { seed }) => cityBike(b, { color: ['#e07a1f', '#2b4a86', '#8f2f2b', '#3b4045'][seed % 4] }), breaksAt: 2, mass: 16, tags: ['cycle'] },
  'bike-stand': { about: 'four hoops for bicycles, 2.3 m', build: (b) => bikeStand(b), breaksAt: 9, mass: 60, tags: ['cycle'] },
  'bike-stand-used': { about: 'four hoops with three bicycles', build: (b) => bikeStand(b, { bikes: 3 }), breaksAt: 9, mass: 110, tags: ['cycle'] },
  'bike-dock': { about: 'docking station with terminal and three shared bicycles, 4.5 m', build: (b) => bikeDock(b), mass: 700, tags: ['cycle', 'light'] },
};
