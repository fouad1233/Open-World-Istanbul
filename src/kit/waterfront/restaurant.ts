import type { ModelBuilderApi, OpeningSpec } from '@contracts';
import { bulbString } from '../props/street/flags.ts';
import { tiledRoof } from '../houses/roofs.ts';
import { pierDeck } from './pier-parts.ts';
import { seaRailing } from './promenade.ts';
import { parasol, tableSet, type TableStyle } from './seating.ts';
import { FREEBOARD, hallWall, sides, spread } from './shore.ts';

export interface PileRestaurantOptions {
  name?: string;
  w?: number;
  /** Depth of the hall and of the open terrace in front of it. */
  d?: number;
  terrace?: number;
  floors?: 1 | 2;
  color?: string;
  trim?: string;
  table?: TableStyle;
  parasols?: boolean;
  sea?: number;
}

/** Fish restaurant on piles over the water (Bebek, Arnavutköy, Rumelikavağı): white timber hall with sliding glass, terrace with laid tables at the railing, strings of bulbs. Shore edge z = 0, the sea at -Z. Seats `sit.<table>.<n>`. */
export function pileRestaurant(b: ModelBuilderApi, o: PileRestaurantOptions = {}): void {
  const { name = 'YAKAMOZ BALIK', w = 18, d = 7, terrace = 6, floors = 1, color = '#f4f1e8', trim = '#2b5a73', table = 'cloth', parasols = false, sea = FREEBOARD } = o, h = 3.3, hz = -d / 2 - 0.6;
  b.at(0, 0, -(d + terrace + 0.6) / 2, (c) => pierDeck(c, { w, d: d + terrace + 0.6, sea, style: 'timber', fenders: '', step: 3.4 }));
  const front = -d - terrace - 0.6;
  seaRailing(b, [[w / 2, 0, -d - 0.6], [w / 2, 0, front], [-w / 2, 0, front], [-w / 2, 0, -d - 0.6]], { style: 'cable', inset: 0.12 });
  b.at(0, 0, hz, (c) => {
    if (b.lod === 2) { c.mat('wood-painted', color).box(w, h * floors, d); for (let f = 0; f < floors; f++) c.mat('curtain-wall', '#a08a5c').box(w + 0.06, h * 0.55, d + 0.06, { y: (f + 0.18) * h, skip: 'tb' }); c.mat('roof-tile').roof('hip', w, d, 1.8, { y: h * floors, overhang: 0.6 }); return; }
    for (let f = 0; f < floors; f++) c.at(0, f * h, 0, (e) => {
      sides(e, w, d, (s, l, side) => {
        const n = Math.max(2, Math.round(l / (side === 1 ? 2.6 : 2))), bay = l / n;
        const open: OpeningSpec[] = spread(n, bay).map((x, i) => (f === 0 && ((side === 0 && i % 3 === 1) || (side === 1 && i === Math.floor(n / 2))) ? { x: l / 2 + x, y: 0, w: bay - 0.42, h: 2.5 } : side === 1 ? { x: l / 2 + x, y: 1, w: 1.1, h: 1.4, window: { panes: [2, 2], surround: 0.1, trim: 'wood-painted' } } : { x: l / 2 + x, y: 0.5, w: bay - 0.42, h: 2.1, window: { panes: [2, 1], frame: 'wood-painted' } }));
        hallWall(s, l, h, open, { mat: 'wood-painted', color, t: 0.16, inside: 'wood-painted', insideColor: '#e9d6ac' });
        if (b.detail) s.mat('wood-painted', trim).box(l + 0.1, 0.2, 0.06, { y: h - 0.24, z: -0.03 }).box(l + 0.06, 0.12, 0.05, { z: -0.025 });
      });
      e.mat('parquet', '#b3834f').box(w - 0.4, 0.03, d - 0.4, { skip: 'b' }).mat('wood-painted', '#e9d6ac').box(w - 0.3, 0.06, d - 0.3, { y: h - 0.08 });
      for (const x of spread(3, w / 3.2)) e.mat('lamp').sphere(0.16, { x, y: h - 0.8, segments: 8 }).light([x, h - 0.9, 0], { color: '#ffc98a', intensity: 90, range: 9, when: 'night' });
    });
    c.at(0, h * floors, 0, (e) => tiledRoof(e, { w, d, eave: 0.7 }));
    // Canvas roof over the first row of the terrace and the lit name.
    c.mat('canvas-awning', trim).at({ y: h - 0.35, z: -d / 2 - 0.04, rx: 0.16 }, (e) => { e.box(w * 0.96, 0.04, 2.3, { z: -1.15 }); if (b.detail) for (const x of spread(Math.floor((w * 0.96) / 0.4), 0.4)) e.mat('canvas-awning', Math.round(x / 0.4 + 100) % 2 ? '#f4f1e8' : trim).box(0.4, 0.22, 0.02, { x, y: -0.2, z: -2.3 }); });
    c.sign(name, Math.min(w * 0.5, 7), 0.75, { y: h * floors + 0.75, z: -d / 2 - 0.5, background: '#10202a', color: '#ffd27a', glow: 1, font: 'neon' }).mat('metal-painted', '#10202a').box(Math.min(w * 0.5, 7) + 0.1, 0.85, 0.06, { y: h * floors + 0.7, z: -d / 2 - 0.46 });
    c.sign(name, Math.min(w * 0.4, 5), 0.55, { y: h - 0.85 + (floors - 1) * h, z: d / 2 + 0.05, ry: Math.PI, background: trim, color: '#fff4d8', glow: 0.8, font: 'serif' });
  });
  const nx = Math.floor((w - 0.8) / 2.3), nz = Math.max(1, Math.floor((terrace - 0.6) / 2.2));
  let t = 0;
  for (const [k, z] of spread(nz, 2.2).entries()) for (const x of spread(nx, 2.3)) { t++; b.at({ x, z: -d - 0.6 - terrace / 2 + z }, (c) => { tableSet(c, { style: table, anchor: `sit.${t}` }); if (parasols && k === 0 && t % 2) parasol(c, { w: 2.6, color: '#f1ecdf' }); }); }
  if (b.lod === 2) return;
  const mast = 2.9;
  for (const x of spread(4, (w - 0.4) / 3)) b.mat('wood-dark').cylinder(0.045, mast, { x, z: front + 0.2, segments: 6 });
  const xs = spread(4, (w - 0.4) / 3);
  for (let i = 1; i < 4; i++) bulbString(b, [xs[i - 1]!, mast, front + 0.2], [xs[i]!, mast, front + 0.2], { sag: 0.35, step: 0.55 });
  for (const x of xs) bulbString(b, [x, mast, front + 0.2], [x, h - 0.2, -d - 0.7], { sag: 0.3, step: 0.7, light: false });
  b.anchor('door.main', [0, 0, 0.6], Math.PI).anchor('npc.waiter', [w / 2 - 1, 0, -d - 1.4]);
}
