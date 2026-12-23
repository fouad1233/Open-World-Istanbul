import type { ModelBuilderApi, OpeningSpec } from '@contracts';
import { tiledRoof } from '../houses/roofs.ts';
import { wallLamp } from '../props/street/lamps.ts';
import { seaRailing } from './promenade.ts';
import { boardingRamp, nameBoard, pierClock, pierDeck, turnstiles, waitingBench } from './pier-parts.ts';
import { FREEBOARD, hallWall, sides, spread } from './shore.ts';

export interface TimberPierOptions {
  name?: string;
  /** Size of the house, without the deck. */
  w?: number;
  d?: number;
  h?: number;
  color?: string;
  trim?: string;
  /** Covered veranda towards the sea, metres. */
  veranda?: number;
  /** Footbridge to the shore, metres. */
  bridge?: number;
  sea?: number;
  /** The movable ramp is called `<gangway>.1`. */
  gangway?: string;
  deck?: 'timber' | 'concrete' | 'none';
}

/** Wooden village pier of the Bosphorus (Kuzguncuk, Kanlıca, Çengelköy): boarded house with tiled hipped roof, veranda on carved posts, deck on piles. The sea is at -Z. */
export function timberPier(b: ModelBuilderApi, o: TimberPierOptions = {}): void {
  const { name = 'KUZGUNCUK', w = 12, d = 6.5, h = 3.5, color = '#efe4c8', trim = '#7a3b2c', veranda = 2.6, bridge = 5, sea = FREEBOARD, deck = 'timber', gangway = 'gangway' } = o;
  const dw = w + 4, front = veranda + 2.6, dd = d + front + 1.2, dz = (1.2 - front) / 2;
  if (deck !== 'none') {
    b.at(0, 0, dz, (c) => pierDeck(c, { w: dw, d: dd, sea, style: deck, fenders: 'n' }));
    if (bridge) {
      b.at(0, 0, d / 2 + 1.2 + bridge / 2, (c) => pierDeck(c, { w: 4, d: bridge, sea, style: deck, fenders: '' }));
      for (const s of [-1, 1]) seaRailing(b, s > 0 ? [[2, 0, d / 2 + 1.2 + bridge], [2, 0, d / 2 + 1.2]] : [[-2, 0, d / 2 + 1.2], [-2, 0, d / 2 + 1.2 + bridge]], { inset: 0.1, color: '#f1eee4' });
    }
    for (const s of [-1, 1]) seaRailing(b, s > 0 ? [[dw / 2, 0, d / 2 + 1.2], [dw / 2, 0, -d / 2 - front + 1.4]] : [[-dw / 2, 0, -d / 2 - front + 1.4], [-dw / 2, 0, d / 2 + 1.2]], { inset: 0.12, color: '#f1eee4' });
  }
  if (b.lod === 2) { b.mat('wood-painted', color).box(w, h, d).mat('curtain-wall').box(w + 0.06, h * 0.4, d + 0.06, { y: h * 0.28, skip: 'tb' }).mat('roof-tile').roof('hip', w, d + veranda, 1.9, { y: h, z: -veranda / 2, overhang: 0.7 }); return; }
  b.mat('wood-deck', '#a98a62').box(w - 0.3, 0.03, d - 0.3, { skip: 'b' });
  sides(b, w, d, (c, l, side) => {
    const n = Math.max(2, Math.round(l / 2.1)) | (side < 2 ? 1 : 0), bay = l / n, open: OpeningSpec[] = spread(n, bay).map((x, i) => (side < 2 && Math.abs(i - (n - 1) / 2) < 1
      ? { x: l / 2 + x, y: 0, w: 1.5, h: 2.5 }
      : { x: l / 2 + x, y: 0.95, w: 1.05, h: 1.65, window: { panes: [2, 3], frame: 'wood-painted', sill: true } }));
    hallWall(c, l, h, open, { mat: 'wood-painted', color, t: 0.16, inside: 'wood-painted', insideColor: '#f4ecd9' });
    if (!b.detail) return;
    c.mat('wood-painted', trim).box(l + 0.08, 0.3, 0.05, { z: -0.025 }).box(l + 0.08, 0.16, 0.05, { y: h - 0.42, z: -0.025 });
    for (const x of [-l / 2 + 0.06, l / 2 - 0.06]) c.box(0.16, h, 0.06, { x, z: -0.03 });
    for (const p of open) {
      const x = l / 2 - p.x, y = p.y, top = y + p.h;
      for (const s of [-1, 1]) c.box(0.12, p.h, 0.05, { x: x + s * (p.w / 2 + 0.06), y, z: -0.025 });
      c.box(p.w + 0.34, 0.14, 0.07, { x, y: top, z: -0.035 }).box(p.w + 0.44, 0.05, 0.13, { x, y: top + 0.14, z: -0.05 });
      if (y > 0) c.mat('wood-painted', '#ffffff').at({ x, y: top - 0.42, z: 0.03 }, (e) => e.lattice(p.w, 0.38, { pattern: 'diamond', step: 0.19, bar: 0.02, depth: 0.02, border: 0.03 })).mat('wood-painted', trim);
    }
  });
  // Veranda: turned posts, knee braces, sawn valance.
  if (veranda) {
    const n = Math.max(3, Math.round(w / 2.6)), step = (w - 0.2) / n, z = -d / 2 - veranda + 0.1;
    b.mat('wood-painted', '#f4efe2');
    for (const x of spread(n + 1, step)) {
      b.box(0.13, h, 0.13, { x, z }).collideBox(0.14, 2.4, 0.14, { x, z });
      if (b.detail) { b.box(0.2, 0.5, 0.2, { x, z }).box(0.2, 0.08, 0.2, { x, y: h - 0.95, z }); for (const s of [-1, 1]) if (Math.abs(x + s * 0.5) < w / 2) b.tube([[x, h - 0.95, z], [x + s * 0.18, h - 0.55, z], [x + s * 0.55, h - 0.34, z]], 0.035, { segments: 5, elbow: 0.3 }); }
    }
    b.box(w, 0.2, 0.1, { y: h - 0.2, z });
    if (b.detail) { b.at(0, h - 0.5, z, (c) => { for (const x of spread(Math.floor(w / 0.3), 0.3)) c.box(0.2, 0.3, 0.025, { x }).at({ x, rz: Math.PI / 4 }, (e) => e.box(0.14, 0.14, 0.025, { y: -0.07 })); }); }
    b.mat('wood-painted', '#e9dcbd').box(w, 0.04, veranda + 0.1, { y: h - 0.02, z: -d / 2 - veranda / 2 });
    for (const x of [-1, 1]) b.at(x * w * 0.3, 0, -d / 2 - 0.45, (c) => waitingBench(c, { w: 2.4, color: '#8d6136', anchor: `sit.${x > 0 ? 'e' : 'w'}` }));
  }
  b.at(0, h, -veranda / 2, (c) => tiledRoof(c, { w, d: d + veranda, eave: 0.75, h: (d + veranda) * 0.24, soffit: '#e9dcbd' }));
  b.at(0, h + 0.12, -d / 2 - veranda - 0.82, (c) => nameBoard(c, name, { h: 0.5 })).at({ z: d / 2 + 0.05, y: 2.75, ry: Math.PI }, (c) => nameBoard(c, `${name} İSKELESİ`, { h: 0.36 }));
  b.at(w * 0.32, 2.75, -d / 2 - veranda + 0.02, (c) => c.at(0, -0.1, 0, (e) => pierClock(e, { r: 0.3 })));
  for (const x of [-w * 0.24, w * 0.24]) b.at(x, 0, -d / 2, (c) => wallLamp(c, { h: 2.6 }));
  b.light([0, 2.9, 0], { color: '#ffd29a', intensity: 90, range: 10, when: 'night' }).mat('lamp').sphere(0.14, { y: 2.85, segments: 8 });
  b.at(-0.2, 0.03, d * 0.2, (c) => turnstiles(c, { count: 2 }));
  b.anchor('door.sea', [0, 0, -d / 2 - 1]).anchor('door.street', [0, 0, d / 2 + 1], Math.PI).anchor('npc.clerk', [w * 0.25, 0, 0], Math.PI);
  if (deck !== 'none') b.at(0, 0, -d / 2 - front, (c) => boardingRamp(c, { name: `${gangway}.1`, w: 1.2 }));
}
