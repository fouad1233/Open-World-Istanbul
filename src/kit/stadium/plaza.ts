/** The forecourt of a stadium or arena: paving, ticket booths, turnstiles, flags and lamps. */
import type { ModelBuilderApi } from '@contracts';
import { floodMast, slab } from './draw.ts';

export interface TicketBoothOptions {
  colour?: string;
  label?: string;
}

/** Little booth selling tickets, window towards -Z. */
export function ticketBooth(b: ModelBuilderApi, opts: TicketBoothOptions = {}): void {
  const { colour = '#b3202c', label = 'BİLET' } = opts;
  b.collideBox(2.2, 2.7, 2);
  if (b.lod === 2) { b.mat('metal-painted', colour).box(2.2, 2.7, 2); return; }
  b.mat('stucco-white').box(2.2, 2.5, 2, { skip: 'b' });
  b.mat('metal-painted', colour).box(2.5, 0.25, 2.3, { y: 2.5 }).box(2.24, 0.9, 2.04, { skip: 'tb' });
  b.mat('glass-lit').quad([0.8, 1.05, -1.011], [-0.8, 1.05, -1.011], [-0.8, 2, -1.011], [0.8, 2, -1.011]);
  b.sign(label, 1.9, 0.42, { y: 2.78, z: -1.05, background: '#14161a', color: '#ffffff', glow: 1 });
  if (b.detail) b.mat('steel').box(1.7, 0.06, 0.25, { y: 1, z: -1.1 });
  b.anchor('queue', [0, 0, -1.8], Math.PI);
}

/** Row of `count` full-height turnstiles along x. */
export function turnstiles(b: ModelBuilderApi, opts: { count?: number } = {}): void {
  const { count = 5 } = opts, w = 1.4;
  if (b.lod === 2) return;
  for (let i = 0; i <= count; i++) {
    const x = (i - count / 2) * w;
    b.mat('steel').box(0.35, 1.05, 1.1, { x, bevel: 0.05, skip: 'b' }).collideBox(0.35, 2.2, 1.1, { x });
    if (i === count || !b.detail) continue;
    b.mat('led-green').box(0.1, 0.06, 0.1, { x, y: 1.06, z: -0.45 });
    b.mat('chrome').cylinder(0.05, 1.1, { x: x + w / 2, segments: 8 });
    for (let k = 0; k < 3; k++) b.at({ x: x + w / 2, y: 0.95, ry: (k * Math.PI * 2) / 3 }, () => b.box(0.55, 0.05, 0.05, { x: 0.3 }));
  }
}

/** Flagpole with a waving flag in a club colour. */
export function flagPole(b: ModelBuilderApi, opts: { h?: number; colour?: string; second?: string } = {}): void {
  const { h = 9, colour = '#b3202c', second = '#f1f1ee' } = opts;
  if (b.lod === 2) return;
  b.mat('steel').cylinder(0.08, h, { top: 0.05, segments: 6 }).collideCylinder(0.1, h);
  b.mat('fabric', colour).at({ x: 1, y: h - 1.4 }, () => b.card(1.9, 0.75, { wave: 0.14 }));
  b.mat('fabric', second).at({ x: 1, y: h - 0.65 }, () => b.card(1.9, 0.55, { wave: 0.14 }));
}

export interface PlazaOptions {
  /** Size of the building it surrounds. */
  w: number;
  d: number;
  /** Width of the paving. */
  apron?: number;
  accent?: string;
}

/** Paved ring round a building of w x d with the entrance side at -Z. */
export function stadiumPlaza(b: ModelBuilderApi, opts: PlazaOptions): void {
  const { w, d, apron = 16, accent = '#b3202c' } = opts;
  const x = w / 2 + apron, z = d / 2 + apron;
  b.mat('plaza-stone');
  slab(b, -x, -z, x, -d / 2, 0.015);
  slab(b, -x, d / 2, x, z, 0.015);
  slab(b, -x, -d / 2, -w / 2, d / 2, 0.015);
  slab(b, w / 2, -d / 2, x, d / 2, 0.015);
  if (b.lod === 2) return;
  const front = -z + 3;
  for (const s of [-1, 1]) {
    b.at({ x: s * 14, z: front }, () => ticketBooth(b, { colour: accent }));
    b.at({ x: s * 17.5, z: front }, () => ticketBooth(b, { colour: accent }));
    b.at({ x: s * 6, z: -d / 2 - 4 }, () => turnstiles(b, { count: 4 }));
    for (let i = 0; i < 5; i++) b.at({ x: s * (24 + i * 5), z: front }, () => flagPole(b, { colour: accent }));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) {
    b.at({ x: sx * (x - 2), z: sz * (z - 4), ry: Math.atan2(sx, sz) }, () => floodMast(b, { h: 9, lamps: [2, 1], light: sz !== 0 && b.detail, intensity: 150, range: 26 }));
  }
}
