import type { ModelBuilderApi } from '@contracts';
import { clockFace } from '../ottoman/civic.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { polygonOutline } from '../ottoman/shapes.ts';
import { entablature, urn } from './entablature.ts';
import { palaceFront, type PalaceStorey } from './front.ts';
import { classicColumn } from './columns.ts';
import { seafrontPalace } from './seafront.ts';
import { horseshoeStairs } from './stairs.ts';
import { lay, MASONRY, type Masonry } from './stone.ts';

/** Small pleasure palace. */
export interface GardenPavilionOptions {
  /** `kucuksu`: 27 x 15 m, two storeys over a cellar; `ihlamur`: one richly carved storey over a cellar. */
  style?: 'kucuksu' | 'ihlamur';
  stone?: Masonry;
}

const CELLAR: PalaceStorey = { h: 2.4, window: { kind: 'grille', w: 1, h: 0.9 }, sill: 0.8, course: 0.4, rustic: true };
const PAIR = { between: 'pair', order: 'composite' } as const;

/** Carved marble pavilion with curved double stairs around a basin (Küçüksu, Ihlamur). Front line at z = 0, building behind it, centred in x. */
export function gardenPavilion(b: ModelBuilderApi, o: GardenPavilionOptions = {}, shared?: Parts): void {
  const small = o.style === 'ihlamur', stone = o.stone ?? MASONRY.marble, out = small ? 1.4 : 1.8;
  const floor: PalaceStorey = small
    ? { h: 6.4, sill: 1.1, course: 1.2, grand: true, between: 'column', order: 'composite', window: { kind: 'segment', w: 1.5, h: 2.9, apron: 0.9 } }
    : { h: 5.4, sill: 1.05, course: 0.7, between: 'column', order: 'composite', window: { kind: 'garland', w: 1.35, h: 2.5, apron: 0.9 } };
  const storeys = small ? [CELLAR, floor] : [CELLAR, floor, { ...floor, h: 5.8, course: 1.1, grand: true, window: { kind: 'arched', w: 1.35, h: 2.7, apron: 0.9 } } satisfies PalaceStorey];
  const middle: PalaceStorey['window'] = { kind: 'arched', w: 1.9, h: small ? 3.5 : 3.1 };
  withParts(b, shared, (parts) => {
    seafrontPalace(b, { stone, storeys, depth: small ? 11 : 15, crownHeight: 1.1, urns: 1, roofHeight: 1.6, sections: [
      { w: small ? 5.4 : 9.6, bays: small ? 1 : 2 }, { w: small ? 6.6 : 7.8, bays: small ? 1 : 3, out, storeys: [undefined, { ...PAIR, window: small ? { ...middle, w: 2.2 } : middle, ...(small ? {} : { between: 'column' }), sill: 0.05 }, small ? undefined : { between: 'column' }], top: 'crest' }, { w: small ? 5.4 : 9.6, bays: small ? 1 : 2 },
    ] }, parts);
    parts.at(b, { x: 0, z: -out }, () => horseshoeStairs(b, { h: CELLAR.h, r: small ? 3 : 3.4, landing: 2.4, stone: stone.trim }, parts));
    b.anchor('door.main', [0, 0, -out - (small ? 7.5 : 8)]);
  });
}

/** Clock tower of the Hamidiye type (Yıldız): octagonal storeys that step back, Moorish windows, four dials and a pointed lead cap. Centred. */
export function hamidiyeClockTower(b: ModelBuilderApi, o: { h?: number; r?: number; hour?: number; stone?: Masonry } = {}, shared?: Parts): void {
  const h = o.h ?? 21, r0 = o.r ?? h * 0.15, s = o.stone ?? MASONRY.beylerbeyi, storeys = [[1, 0.3], [0.8, 0.26], [0.64, 0.2]] as const;
  withParts(b, shared, (parts) => {
    lay(b, s.trim).extrude(polygonOutline(8, r0 * 1.55), 0.35).extrude(polygonOutline(8, r0 * 1.32), 0.35, { y: 0.35 });
    b.collideCylinder(r0 * 1.15, h * 0.8);
    let y = 0.7;
    storeys.forEach(([k, share], i) => {
      const r = r0 * k, sh = h * share, side = 2 * r * Math.tan(Math.PI / 8), plan = polygonOutline(8, r);
      parts.ring(b, 8, r, (n) => {
        const dial = i === 2 && n % 2 === 0;
        parts.at(b, { x: 0, y, z: 0 }, () => {
          palaceFront(b, { w: side + 0.01, bays: 1, stone: s, storeys: [{ h: sh, sill: sh * 0.2, course: 0, window: dial || (i === 0 && n % 2) ? null : { kind: 'moorish', w: side * 0.36, h: sh * 0.5 } }] }, parts);
          if (b.lod === 2) lay(b, s.wall).quad([side / 2, 0, 0], [-side / 2, 0, 0], [-side / 2, sh, 0], [side / 2, sh, 0]);
          if (dial) clockFace(b, { r: side * 0.42, y: sh * 0.52, z: -0.05, hour: o.hour ?? 10.15 });
          if (b.detail) b.at(side / 2, 0.02, 0, () => classicColumn(b, { h: sh - 0.7, order: 'moorish', r: side * 0.05, shaft: s.trim, trim: s.trim, slight: true }));
        });
      }, { start: Math.PI / 2 });
      b.at(0, y + sh - 0.7, 0, () => entablature(b, { plan, h: 0.7, out: 0.45, dentils: i < 2, stone: s.trim }));
      lay(b, s.trim).extrude(plan, 0.12, { y: y + sh - 0.12, caps: 'top' });
      if (b.lod < 2 && i < 2) b.ring(8, r * 1.02, () => b.at(side / 2, y + sh, 0.15, () => urn(b, { h: 0.8, stone: s.trim })), { start: Math.PI / 2 });
      y += sh;
    });
    const r = r0 * 0.68, rest = h - y;
    b.mat('lead').lathe([[r * 1.25, y], [r * 1.2, y + 0.15], [r * 0.8, y + rest * 0.2], [r * 0.62, y + rest * 0.42], [r * 0.2, y + rest * 0.6], [0.06, y + rest * 0.85], [0, h]], { segments: 8, flat: true, caps: false });
    b.light([0, 1, -r0 * 2.4], { color: '#ffdcae', intensity: 420, range: 26, when: 'night', direction: [0, 0.95, 0.3], angle: 0.6 });
    b.anchor('door.main', [0, 0, -r0 * 2]);
  });
}
