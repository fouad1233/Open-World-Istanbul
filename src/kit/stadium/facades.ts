/** The outer wall of a stadium: stone colonnade, white fins, stone arcade, lit panel skin or open concrete frame, with gates that stay passable. */
import type { ModelBuilderApi } from '@contracts';
import { at, type Ring, type Segment } from './plan.ts';

export type FacadeKind = 'colonnade' | 'fins' | 'arches' | 'skin' | 'frame' | 'none';

export interface FacadeOptions {
  kind?: FacadeKind;
  /** Light of the facade at night. */
  accent?: string;
  /** Segment numbers that are open below 4.5 m. */
  gates?: ReadonlySet<number>;
  /** Name in raised letters on the four sides. */
  name?: string;
}

const GATE_H = 4.5;

/** Frame on the chord of a segment at offset `d`: x along the wall, -Z looks out. */
export function onWall(b: ModelBuilderApi, ring: Ring, s: Segment, d: number, fn: (len: number) => void): void {
  const p = at(ring.r, s.a, d, 0), q = at(ring.r, s.b, d, 0);
  const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
  b.at({ x: (p[0] + q[0]) / 2, z: (p[2] + q[2]) / 2, ry: Math.atan2(p[2] - q[2], q[0] - p[0]) + Math.PI }, () => fn(len));
}

/** One bay of the wall in its own frame, from `y0` to `h`. */
function bay(b: ModelBuilderApi, kind: FacadeKind, len: number, h: number, y0: number, n: number, accent: string): void {
  const W = len + 0.04;
  const sheetAt = (z: number, a: number, c: number): void => { b.quad([W / 2, a, z], [-W / 2, a, z], [-W / 2, c, z], [W / 2, c, z]); };
  if (kind === 'colonnade') {
    // Tall square stone columns before dark glass, a cornice, and a glazed floor with slim struts up to the roof.
    const top = h * 0.72;
    b.mat('window'); sheetAt(0.7, y0, top); sheetAt(1, top + 1.4, h);
    b.mat('limestone-pale').box(W, 1.4, 1.2, { y: top, z: 0.2, skip: 'k' });
    const count = Math.max(1, Math.round(len / 3.6));
    if (b.lod === 0) {
      for (let i = 0; i < count; i++) b.box(0.95, top - y0, 0.95, { x: -len / 2 + ((i + 0.5) * len) / count, y: y0, z: 0.1, skip: 'tbk' });
      b.mat('steel', '#e4e6e8');
      for (let i = 0; i < count; i++) b.box(0.18, h - top - 1.4, 0.18, { x: -len / 2 + ((i + 0.5) * len) / count, y: top + 1.4, z: 0.4, skip: 'tbk' });
    }
    b.mat('neon', accent); sheetAt(-0.42, top + 0.55, top + 0.8);
  } else if (kind === 'fins') {
    b.mat('window'); sheetAt(0.5, y0, h - 1.6);
    b.mat('stucco-white', '#e4e2da'); sheetAt(-0.1, h - 1.6, h);
    if (b.lod > 0) return;
    const count = Math.max(1, Math.round(len / 1.5));
    for (let i = 0; i < count; i++) b.box(0.32, h - y0 - 1.6, 0.9, { x: -len / 2 + ((i + 0.5) * len) / count, y: y0, z: 0.05, skip: 'bk' });
    b.mat('neon', accent); sheetAt(0.45, h - 2.2, h - 1.7);
  } else if (kind === 'skin') {
    // Slanted metal panels in horizontal courses; a thin line of light under every second one.
    const rows = b.lod > 0 ? 3 : 6, step = (h - y0) / rows;
    for (let k = 0; k < rows; k++) {
      const a = y0 + k * step;
      b.mat('metal-painted', k % 2 ? '#b9bec3' : '#8c1f22');
      b.quad([W / 2, a, -0.35], [-W / 2, a, -0.35], [-W / 2, a + step - 0.5, 0.1], [W / 2, a + step - 0.5, 0.1]);
      b.mat(k % 2 ? 'neon' : 'concrete-dark', k % 2 ? accent : undefined);
      b.quad([W / 2, a + step - 0.5, 0.1], [-W / 2, a + step - 0.5, 0.1], [-W / 2, a + step, -0.35], [W / 2, a + step, -0.35]);
    }
  } else if (kind === 'arches') {
    const count = Math.max(1, Math.round(len / 5.2)), w = len / count;
    if (b.lod > 0) { b.mat('limestone', '#d8ccb0'); sheetAt(0, y0, h); b.mat('glass-lit'); sheetAt(-0.05, Math.max(y0, 1), h * 0.7); return; }
    b.mat('window'); sheetAt(1.1, y0, h - 2);
    b.mat('limestone', '#d8ccb0');
    const openings = [];
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * w;
      if (y0 === 0) openings.push({ x, y: 0.05, w: w * 0.62, h: 4.6, shape: 'round' as const });
      openings.push({ x, y: 6 - y0, w: w * 0.55, h: Math.max(2, h - 10), shape: 'round' as const });
    }
    b.wall(W, h - y0, 0.8, openings, { y: y0, glass: 'none', frame: 'limestone-pale' });
    b.mat('limestone-pale').box(W, 0.5, 0.6, { y: 5.2, z: -0.2 }).box(W, 0.8, 1, { y: h - 0.8, z: -0.3 });
    for (let i = 0; i <= count; i++) b.box(0.5, h - 6.5, 0.35, { x: -len / 2 + i * w, y: 5.7, z: -0.15, skip: 'bk' });
  } else if (kind === 'frame') {
    b.mat('window'); sheetAt(0.7, y0, h);
    b.mat('concrete', '#cbc8c0');
    for (let y = 4.2; y < h; y += 4.2) if (y > y0) b.box(W, 0.45, 1, { y: y - 0.45, z: 0.3, skip: 'k' });
    b.box(0.7, h - y0, 1, { x: -len / 2 + 0.35, y: y0, z: 0.3, skip: 'bk' });
    if (n % 7 === 3) { b.mat('metal-painted', accent).box(Math.min(3.4, len), h - y0 + 1.5, 1.2, { y: y0, z: -0.3 }); }
  }
}

/** Draws the outer wall of a bowl at offset `d`, `h` high, with its collision. */
export function stadiumFacade(b: ModelBuilderApi, ring: Ring, d: number, h: number, opts: FacadeOptions = {}): void {
  const { kind = 'fins', accent = '#ff5a3c', gates } = opts;
  if (kind === 'none') return;
  let entrances = 0;
  ring.segments.forEach((s, i) => {
    const gate = gates?.has(i) ?? false, y0 = gate ? GATE_H : 0;
    onWall(b, ring, s, d, (len) => {
      if (b.lod === 2) {
        const stone = kind === 'arches' || kind === 'colonnade';
        b.mat(stone ? 'limestone' : 'stucco-white', stone ? '#d8ccb0' : '#cfd2d4');
        b.quad([len / 2, 0, 0], [-len / 2, 0, 0], [-len / 2, h, 0], [len / 2, h, 0]);
      } else bay(b, kind, len, h, y0, i, accent);
      // The back of the wall, seen from the stands.
      if (b.lod === 0) { b.mat('concrete', '#8f8c85'); b.quad([-len / 2, Math.max(y0, h - 6), 1.2], [len / 2, Math.max(y0, h - 6), 1.2], [len / 2, h, 1.2], [-len / 2, h, 1.2]); }
      if (!gate) b.collideBox(len + 0.3, h, 0.8, { z: 0.5 });
      else {
        b.collideBox(len + 0.3, h - GATE_H, 0.8, { y: GATE_H, z: 0.5 });
        if (b.detail) { b.mat('metal-painted', accent).box(len, 0.5, 1.6, { y: GATE_H, z: -0.4 }); b.sign(`KAPI ${String.fromCharCode(65 + (entrances % 6))}`, Math.min(5, len), 1, { y: GATE_H + 0.7, z: -0.5, background: '#14161a', color: '#ffffff', glow: 1 }); }
        entrances++;
        b.anchor(`gate.${entrances}`, [0, 0, -3]);
      }
    });
  });
  if (opts.name && b.lod < 2) {
    // Letters on the middle of the two long sides, proud of everything in front of the wall.
    for (const side of [-1, 1]) {
      b.at({ z: side * (ring.hz + d + 1.6), ry: side < 0 ? 0 : Math.PI }, () => {
        const size = Math.min(3, h * 0.12), y = h - size - 1.9;
        b.mat('metal-painted', '#17191e').box(opts.name!.length * size * 0.82 + 3, size + 1.6, 0.4, { y: y - 0.8, z: 0.4 });
        b.mat('led-white').text(opts.name!, size, { y, z: 0.1, depth: 0.15, align: 'center' });
      });
    }
  }
}
