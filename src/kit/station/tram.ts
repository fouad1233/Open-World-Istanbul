import type { Vec2 } from '@contracts';
import { departureBoard, ticketMachine } from '../props/street/stops.ts';
import { turnstiles } from '../waterfront/pier-parts.ts';
import { catenaryMast, overheadLine } from './lines.ts';
import { type B, PLATFORM, beam, copies, fit, glassPane, platformBench, spread } from './parts.ts';
import { railPlatform, railTrack } from './railway.ts';
import { TRANSIT, lineBadge, nameBoard } from './symbol.ts';

/** Shelter of a tram stop along x, open to -Z: steel frames, thin curved roof of milky glass, back wall of glass, bench, name band. */
export function tramShelter(b: B, o: { w?: number; name?: string; line?: string; color?: string } = {}): void {
  const { w = 8, name = 'ÇINARALTI', line = 'T1', color = TRANSIT.tram } = o, steel = '#7f8a90', h = 2.55;
  const curve: Vec2[] = [[-1.5, h + 0.34], [-0.9, h + 0.3], [0, h + 0.16], [0.7, h], [0.9, h - 0.06]];
  b.mat(b.lod === 2 ? 'metal-painted' : 'glass', '#c9dcdc');
  beam(b, [...curve, ...[...curve].reverse().map(([z, y]): Vec2 => [z, y + 0.05])], w + 0.5);
  b.collideBox(w, 2.4, 0.12, { z: 0.75 });
  if (b.lod === 2) return;
  const xs = fit(w, 2.6);
  copies(b, xs.map((x) => ({ x, z: 0 })), (c) => {
    c.mat('metal-painted', steel).box(0.11, h, 0.11, { z: 0.75 });
    if (c.detail) c.tube([[0, h - 0.35, 0.75], [0, h - 0.02, 0.2], [0, h + 0.2, -1.4]], 0.045, { segments: 6 }).tube([[0, h - 0.1, 0.78], [0, h + 0.14, 0], [0, h + 0.26, -1.4]], 0.035, { segments: 5 });
    else c.box(0.08, 0.1, 2.1, { y: h + 0.02, z: -0.3 });
  });
  b.mat('metal-painted', steel).box(w + 0.4, 0.07, 0.07, { y: h + 0.23, z: -1.4 }).box(w + 0.4, 0.07, 0.07, { y: h - 0.1, z: 0.8 });
  for (let i = 1; i < xs.length; i++) glassPane(b, xs[i]! - xs[i - 1]! - 0.16, 1.85, { x: (xs[i]! + xs[i - 1]!) / 2, y: 0.25, z: 0.75 });
  b.at(0, 0, 0.45, (c) => platformBench(c, { w: Math.min(3.4, w - 3), mat: 'steel', back: false }));
  b.at({ y: h - 0.42, z: 0.62 }, (c) => { nameBoard(c, name, { color, w: Math.min(w - 1, 3.4), h: 0.36 }); lineBadge(c, line, { size: 0.34, color, x: Math.min(w - 1, 3.4) / 2 + 0.42, y: 0.18, z: -0.02 }); });
  if (b.detail) for (const x of spread(Math.max(1, Math.round(w / 5)), 5)) { b.mat('lamp').box(1.3, 0.04, 0.12, { x, y: h + 0.06, z: 0 }); b.light([x, h - 0.15, -0.3], { color: '#f4f6ff', intensity: 45, range: 8, when: 'night' }); }
}

export interface TramStopOptions {
  name?: string;
  line?: string;
  towards?: readonly [string, string];
  length?: number;
  /** Width of one platform. */
  width?: number;
  /** `side` = platforms outside the two tracks, `island` = one between them. */
  layout?: 'side' | 'island';
  /** Turnstiles and card machine at the -Z end. */
  gates?: boolean;
  wires?: boolean;
  color?: string;
}

/** Tram stop of the T1 type along z, street at y = 0: two tracks in stone paving, low platforms with ramps, shelters, railings to the road, turnstiles, displays, masts with wires. */
export function tramStop(b: B, o: TramStopOptions = {}): void {
  const { name = 'ÇINARALTI', line = 'T1', towards = ['KABATAŞ', 'BAĞCILAR'], length = 46, width = 3, layout = 'side', gates = true, wires = true, color = TRANSIT.tram } = o, { h, edge } = PLATFORM.tram;
  const island = layout === 'island', w = island ? width + 1.4 : width, track = island ? w / 2 + edge : 1.65, px = island ? [0] : [-(track + edge + w / 2), track + edge + w / 2], run = h * 9;
  for (const x of [-track, track]) b.at(x, 0, 0, (c) => railTrack(c, { length: length + 2 * run + 6, bed: 'street' }));
  if (!island) b.mat('plaza-stone', '#8f887d').box(track * 2 - 2.8, 0.2, length + 2 * run + 6, { y: -0.215 });
  for (const x of px) b.at(x, 0, 0, (c) => {
    const s = Math.sign(x), rail = s * (w / 2 - 0.12);
    railPlatform(c, { length, width: w, h, edges: island ? 'both' : s < 0 ? 'left' : 'right', ramps: 'ns', foot: 0.2, mat: 'paving-slab', color: '#b9b5ac' });
    if (c.lod === 2) { c.at({ y: h, ry: s < 0 ? -Math.PI / 2 : Math.PI / 2 }, (d) => tramShelter(d, { w: length * 0.5 })); return; }
    const facing = s < 0 ? -Math.PI / 2 : Math.PI / 2;
    c.at(0, h, 0, (d) => {
      const place = (z: number, ry: number, x0: number): void => void d.at({ x: x0, z, ry }, (e) => tramShelter(e, { w: 9.4, name, line, color }));
      if (island) { place(-length * 0.16, Math.PI / 2, -0.55); place(length * 0.2, -Math.PI / 2, 0.55); }
      else { place(-length * 0.16, facing, rail - s * 0.95); place(length * 0.24, facing, rail - s * 0.95); }
      if (!island) {
        d.mat('steel', '#c3c8ca').balustrade([[rail, 0, -length / 2 + 1], [rail, 0, length / 2]], { h: 1.15, post: 2, style: 'glass' });
        d.collideBox(0.12, 1.2, length - 1, { x: rail });
      }
      d.at({ z: -length * 0.38, x: island ? 0 : rail - s * 0.7 }, (e) => {
        e.mat('metal-painted', '#7f8a90').cylinder(0.05, 3.1, { segments: 8 });
        for (const ry of [0, Math.PI]) e.at({ ry, y: 2.6 }, (f) => departureBoard(f, [[line, x < 0 || island ? towards[0] : towards[1], '3'], [line, x < 0 || island ? towards[0] : towards[1], '8']], { w: 1.15, h: 0.42 }));
      });
      if (gates) d.at({ z: -length / 2 + 1.4 }, (e) => {
        e.at({ x: island ? 0 : s * -0.1, ry: Math.PI }, (f) => turnstiles(f, { count: island ? 3 : 2, color, anchors: true }));
        e.at({ x: rail - s * 0.45, z: -1.7, ry: facing }, (f) => { if (!island) ticketMachine(f, { color }); });
      });
      d.anchor(`platform.${x < 0 || island ? 1 : 2}`, [0, 0, 1], facing);
    });
  });
  if (!wires) return;
  for (const z of [-length / 2 - 1, length / 2 + 1]) b.at(island ? 0 : 0, 0, z, (c) => {
    if (island) c.at(0, 0, 0, (d) => catenaryMast(d, { reach: track, both: true, round: true, color: '#5c666b', h: 7.4 }));
    else for (const s of [-1, 1]) c.at({ x: s * (track + edge + w + 0.25), ry: s < 0 ? Math.PI : 0 }, (d) => catenaryMast(d, { reach: edge + w + 0.25, round: true, color: '#5c666b', h: 7.4 }));
  });
  for (const x of [-track, track]) b.at(x, 0, 0, (c) => overheadLine(c, { length: length + 2 * run + 6, tram: true }));
}
