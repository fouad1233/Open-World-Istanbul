/** The two dark brick institutes on the east side: huge glass ends, long sides behind a brick screen that branches like a tree. */
import type { ModelBuilderApi } from '@contracts';
import { body, rect } from './body.ts';
import { bays, over, plain, type Dress } from './dress.ts';
import { doorway } from './entrance.ts';
import { hut, plant, solar } from './roof.ts';
import { BLACK, DARK_BRICK, WHITE } from './skins.ts';

const TOP = 14.6;

/** Dark glass behind trunks and branches of brick. */
export const lace: Dress = (f) => {
  const { b } = f, [l, r, y0, y1] = [1.4, f.w - 1.4, 1, TOP - 0.9];
  f.skin(DARK_BRICK).rect(0, 0, l, f.h).rect(r, 0, f.w, f.h).rect(l, 0, r, y0).rect(l, y1, r, f.h);
  if (b.lod === 2) return void f.rect(l, y0, r, y1);
  f.reveal(l, y0, r, y1, 0.45);
  const floors = 4, cols = Math.round((r - l) / 3.6), w = (r - l) / cols, h = (y1 - y0) / floors;
  for (let k = 0; k < floors; k++) for (let i = 0; i < cols; i++) {
    b.mat('window', '#25313a');
    f.rect(l + w * i, y0 + h * k, l + w * (i + 1), y0 + h * (k + 1), -0.45);
  }
  f.skin(DARK_BRICK);
  const trunks = Math.round((r - l) / (b.detail ? 1.75 : 3)), step = (r - l) / trunks, levels = b.detail ? 8 : 4;
  // Every trunk is a chain of joints that wander sideways; branches lead to the next trunk.
  const joints = Array.from({ length: trunks + 1 }, (_, i) => Array.from({ length: levels + 1 }, () => Math.min(r - 0.2, Math.max(l + 0.2, l + step * i + b.random(-0.42, 0.42) * step))));
  const beam = (u0: number, v0: number, u1: number, v1: number, t0: number, t1: number): void => {
    b.quad(f.at(u0 - t0, v0, 0), f.at(u0 + t0, v0, 0), f.at(u1 + t1, v1, 0), f.at(u1 - t1, v1, 0));
    if (!b.detail) return;
    b.quad(f.at(u0 - t0, v0, -0.4), f.at(u0 - t0, v0, 0), f.at(u1 - t1, v1, 0), f.at(u1 - t1, v1, -0.4));
    b.quad(f.at(u0 + t0, v0, 0), f.at(u0 + t0, v0, -0.4), f.at(u1 + t1, v1, -0.4), f.at(u1 + t1, v1, 0));
  };
  const y = (k: number): number => y0 + ((y1 - y0) * k) / levels;
  joints.forEach((t, i) => {
    for (let k = 0; k < levels; k++) {
      const thick = 0.34 - (0.16 * k) / levels;
      beam(t[k]!, y(k), t[k + 1]!, y(k + 1), thick, thick - 0.02);
      const next = joints[i + (b.random() < 0.5 ? 1 : -1)];
      if (next && b.random() < 0.7) beam(t[k]!, y(k), next[k + 1]!, y(k + 1), 0.16, 0.1);
    }
  });
};

/** One sheet of glass in a black grid, framed by brick. */
const end = (door?: string): Dress => over(
  bays({ wall: DARK_BRICK, every: 5.6, pier: 0.14, piers: BLACK, margin: 1.5, from: 1.1, to: TOP - 1.3, slab: 0.4, slabs: BLACK, deep: 0.5, glazing: { grid: [4, 2], tint: '#2a363d' } }),
  (f) => door && doorway(f, { w: 5, h: 2.8, d: 0.25, steps: 1, name: door, letters: [0.5, TOP - 1, 0.03], ink: ['metal-painted', '#e8e6df'], main: true }),
);

export function brickBlock(b: ModelBuilderApi, w: number, d: number, name: string): void {
  const roof = body(b, { plan: rect(0, 0, w, d), storeys: [3.6, 3.6, 3.6, 3.8], parapet: 0.9, coping: ['concrete', '#d6d4ce'], roof: ['roof-felt', '#b9b7b0'], wall: plain(DARK_BRICK), sides: { left: end(), right: end(name), front: lace, back: lace } });
  for (const x of [-w / 3, 0, w / 3]) solar(b, w / 3.6, d * 0.34, { x, y: roof, z: d * 0.24 });
  for (const x of [-w / 3, w / 3]) solar(b, w / 3.6, d * 0.34, { x, y: roof, z: -d * 0.24 });
  hut(b, 7, 2.6, 6, { x: 0, z: -d * 0.22, y: roof }, WHITE[1]);
  plant(b, { x: 5, z: -d * 0.22, y: roof }, 6, 0);
}
