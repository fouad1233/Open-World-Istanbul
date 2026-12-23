import type { ModelBuilderApi, Vec2 } from '@contracts';
import { rectPlan } from '../houses/shapes.ts';
import { arcade } from '../ottoman/arcades.ts';
import { drum, leadDome } from '../ottoman/domes.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { inscription } from '../ottoman/portal.ts';
import { iznikPanel } from '../ottoman/tiles.ts';
import { palaceDoor } from './city.ts';
import { crestRow, paintedEaves } from './crests.ts';
import { entablature } from './entablature.ts';
import { palaceBlock, storeyFeet, type PalaceStorey } from './front.ts';
import { grandStairs } from './stairs.ts';
import { lay, MASONRY, type Masonry } from './stone.ts';

/** Public building of the first national style. */
export interface NationalHallOptions {
  w?: number;
  d?: number;
  /** Storeys above the ground floor. */
  floors?: number;
  /** Domed towers at the front corners. */
  towers?: boolean;
  /** High pointed arches with stairs before the middle; number of arches, 0 = none. */
  porch?: number;
  tiles?: boolean;
  stone?: Masonry;
}

/** Neo-Ottoman building of the first national style (Great Post Office, Vakıf Han): pointed arches, tile fields, broad eaves, domed corner towers, high porch. Centred, front at z = -d / 2. */
export function nationalHall(b: ModelBuilderApi, o: NationalHallOptions = {}, shared?: Parts): void {
  const w = o.w ?? 62, d = o.d ?? 30, n = o.floors ?? 3, stone = o.stone ?? MASONRY.national, porch = o.porch ?? 3, tw = 8.4, out = 1.4, bays = Math.round(w / 4) | 1, tiles = o.tiles ?? true;
  const storeys: PalaceStorey[] = [
    { h: 5.4, sill: 1.2, course: 0.6, rustic: true, window: { kind: 'arched', w: 1.6, h: 3 } },
    ...Array.from({ length: n }, (_, i): PalaceStorey => ({ h: 5.3, sill: 0.8, course: i === n - 1 ? 1.1 : 0.4, grand: i === n - 1, between: i === n - 1 ? 'none' : 'pilaster', order: 'moorish', window: i === n - 1 ? { kind: 'pointed', w: 1.6, h: 2.7 } : tiles && i === 0 ? { kind: 'tiled', w: 1.6, h: 2.35 } : { kind: 'pointed', w: 1.6, h: 3 } }))];
  const feet = storeyFeet(storeys), top = feet[feet.length - 1]!, turret = 4.4;
  withParts(b, shared, (parts) => {
    const plan = rectPlan(w, d);
    palaceBlock(b, { w, d, storeys, stone, front: { bays }, crown: 'plain', roof: 'none' }, parts);
    b.at(0, top, 0, () => { paintedEaves(b, { plan, out: 1.7, rise: 1.3, inner: 5, colors: EAVES }); b.mat('lead').roof('hip', w - 9.8, d - 9.8, 1.4, { y: 1.45 }); });
    parts.at(b, { x: 0, z: -d / 2 }, () => {
      if (o.towers !== false) for (const x of [1, -1]) parts.at(b, { x: x * (w / 2 - tw / 2 + 0.5), z: tw / 2 - out }, () => {
        const upper: PalaceStorey = { h: turret, sill: 0.8, course: 0.9, grand: true, window: { kind: 'pointed', w: 1.5, h: 2.3 } }, corner = rectPlan(tw, tw);
        const face = { bays: 2 };
        palaceBlock(b, { w: tw, d: tw, storeys: [...storeys, upper], stone, front: face, left: face, right: face, back: face, crown: 'plain', roof: 'flat' }, parts);
        parts.at(b, { x: 0, y: top + turret, z: 0 }, () => {
          crestRow(b, { plan: corner, kind: 'palmette', h: 0.9, step: 0.7, stone: stone.trim }, parts);
          drum(b, { r: tw * 0.41, h: 1.7, windows: 8 }, parts);
          b.at(0, 1.7, 0, () => leadDome(b, { r: tw * 0.41, rise: tw * 0.36, alem: 2.4 }));
        });
      });
      if (porch > 0) {
        const bay = 4.4, L = bay * porch, deep = 3.6, h = feet[3] ?? top, rise = 1.4;
        lay(b, stone.trim).box(L + 1.6, rise, deep + 0.5, { z: -deep / 2 - 0.2, skip: 'b' }).collideBox(L + 1.6, rise, deep + 0.5, { z: -deep / 2 - 0.2 });
        parts.at(b, { x: 0, y: rise, z: -deep }, () => arcade(b, { bays: porch, bay, columnH: h - rise - 4.6, top: h - rise, depth: 0.8, stone: stone.wall.mat, colors: [stone.trim.tint, '#a8604c'] }, parts));
        for (const x of [1, -1]) {
          lay(b, stone.wall).box(1, h, deep + 0.4, { x: x * (L / 2 + 0.5), z: -deep / 2 - 0.2, skip: 'b' }).collideBox(1, h, deep + 0.4, { x: x * (L / 2 + 0.5), z: -deep / 2 - 0.2 });
          if (tiles) for (const y of [rise + 3.4, rise + 7]) iznikPanel(b, 0.7, 2.6, { x: x * (L / 2 + 0.5), y, z: -deep - 0.42 });
        }
        if (tiles) for (const x of [0.46, -0.46]) iznikPanel(b, 1.1, 1.5, { x: x * L, y: h - 2.3, z: -deep - 0.42 });
        inscription(b, bay * porch * 0.52, 1.1, { y: h - 1.5, z: -deep - 0.46 });
        const roof: Vec2[] = [[L / 2 + 1, 0], [L / 2 + 1, -deep - 0.4], [-L / 2 - 1, -deep - 0.4], [-L / 2 - 1, 0]];
        parts.at(b, { x: 0, y: h, z: 0 }, () => {
          lay(b, stone.trim).box(L + 2, 0.9, deep + 0.4, { z: -deep / 2 - 0.2, skip: 'k' });
          entablature(b, { plan: roof, closed: false, h: 0.9, dentils: true, stone: stone.trim });
          parts.at(b, { x: 0, y: 0.9, z: 0 }, () => crestRow(b, { plan: roof, closed: false, kind: 'palmette', h: 0.8, step: 0.7, stone: stone.trim }, parts));
        });
        for (let i = 0; i < porch; i++) b.at(((porch - 1) / 2 - i) * bay, rise, -0.12, () => palaceDoor(b, { w: 2, h: 3.4, style: 'plain', stone }));
        b.at(0, 0, -deep - 0.45, () => grandStairs(b, { w: L - 1, h: rise, stone: stone.trim }));
        b.light([0, h * 0.6, -deep * 0.5], { color: '#ffcf90', intensity: 300, range: 18, when: 'night' });
        b.light([0, 0.6, -deep - 10], { color: '#ffd9a3', intensity: 700, range: 30, when: 'night', direction: [0, 0.75, 0.65], angle: 0.9 });
        b.anchor('door.main', [0, 0, -deep - 5]);
      }
      for (const x of [1, -1]) b.light([x * w * 0.36, 0.8, -4], { color: '#ffd9a3', intensity: 600, range: 28, when: 'night', direction: [0, 0.92, 0.4], angle: 0.9 });
    });
  });
}
const EAVES = { field: '#8d6239', panels: ['#8c342b', '#2f6052'], edge: '#e2d6bd' };
