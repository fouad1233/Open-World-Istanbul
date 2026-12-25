import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { outlineOf, plate, rim } from '../houses/shapes.ts';
import { clockFace } from '../ottoman/civic.ts';
import { archRing } from '../ottoman/domes.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { inscription } from '../ottoman/portal.ts';
import { polygonOutline } from '../ottoman/shapes.ts';
import { classicColumn, pedestal } from './columns.ts';
import { crestRow } from './crests.ts';
import { entablature, pediment, urn } from './entablature.ts';
import { ironLeaf } from './ironwork.ts';
import { palaceBlock, palaceFront } from './front.ts';
import { festoon, reliefPanel, sunburst } from './relief.ts';
import { lay, MASONRY, type Masonry } from './stone.ts';

/** Triumphal gate of a palace. */
export interface PalaceGateOptions {
  /** Clear width and height of the passage. */
  w?: number;
  h?: number;
  depth?: number;
  /** `sultan`: taller, coupled columns carry a crown with the imperial sun; `treasury`: with a clock and a closed attic. */
  style?: 'sultan' | 'treasury';
  /** Length of the curved walls at both sides; 0 = none. */
  wings?: number;
  /** Opening angle of the iron leaves. */
  open?: number;
  stone?: Masonry;
}

/** Outline of a block with projecting piers at the front and the back. */
const brokenPlan = (half: number, pier: number, z: number, out: number): Vec2[] => {
  const front: Vec2[] = [[half, -z - out], [half - pier, -z - out], [half - pier, -z], [pier - half, -z], [pier - half, -z - out], [-half, -z - out]];
  return [...front, ...front.map(([x, v]): Vec2 => [-x, -v])];
};

/** Monumental baroque gate in the manner of the Sultan and Treasury Gates of Dolmabahçe: arch between coupled columns, crown with the imperial sun, curved wings. Passage along z, centred. */
export function palaceGate(b: ModelBuilderApi, o: PalaceGateOptions = {}, shared?: Parts): void {
  const treasury = o.style === 'treasury', w = o.w ?? 4.6, h = o.h ?? (treasury ? 6.8 : 8), d = o.depth ?? 3.6, s = o.stone ?? MASONRY.dolmabahce, pier = 3.7, half = w / 2 + pier, out = 1.15, ped = 2, eh = 1.7, body = h + 1.1;
  withParts(b, shared, (parts) => {
    lay(b, s.wall).arch(w, h, d, { shape: 'round', pier, top: body - h });
    for (const x of [1, -1]) b.collideBox(pier, body, d + out * 2, { x: x * (w / 2 + pier / 2) });
    const plan = brokenPlan(half, pier, d / 2, out), core = brokenPlan(half - 0.35, pier - 0.6, d / 2 - 0.1, out - 0.3), up = treasury ? 3.4 : 4, atticW = w + pier * 1.15;
    const slabOf = (p: readonly Vec2[], y: number, t: number): void => void lay(b, s.trim).extrude(p, t, { y });
    if (b.lod < 2) {
      slabOf(plan, body, eh);
      b.at(0, body, 0, () => entablature(b, { plan, h: eh, out: 0.75, dentils: true, stone: s.trim }));
      slabOf(core, body + eh, 0.7);
    } else lay(b, s.trim).box(half * 2, eh, d + out * 2, { y: body });
    // Crown: attic with scrolls, the sun or a clock, a segment gable and urns.
    b.at(0, body + eh, 0, () => {
      lay(b, s.wall).box(atticW, up, d * 0.8, { skip: 'b' });
      if (b.lod === 2) return;
      b.at(0, up, 0, () => entablature(b, { plan: [[atticW / 2, -d * 0.4], [-atticW / 2, -d * 0.4], [-atticW / 2, d * 0.4], [atticW / 2, d * 0.4]], h: 0.55, kind: 'course', stone: s.trim }));
      lay(b, s.trim).box(atticW * 0.62, 0.55, d * 0.8, { y: up });
    });
    for (const ry of [0, Math.PI]) parts.at(b, { x: 0, z: 0, ry }, () => {
      for (const x of [1, -1]) {
        for (const k of [0.95, pier - 0.95]) {
          const cx = x * (w / 2 + k);
          if (b.lod < 2) b.at(cx, 0, -d / 2 - 0.55, () => pedestal(b, { w: 1.2, h: ped, stone: s.trim }));
          parts.add('gate-column', { x: cx, y: ped, z: -d / 2 - 0.55 }, () => classicColumn(b, { h: body - ped, order: 'composite', shaft: s.shaft, trim: s.trim, fluted: true }));
        }
        if (b.lod === 2) lay(b, s.trim).box(pier, body, out, { x: x * (w / 2 + pier / 2), z: -d / 2 - out / 2 });
        if (!b.detail) continue;
        b.at(x * (w / 2 + pier / 2), 2.4, -d / 2, () => reliefPanel(b, { w: 0.9, h: body - 4.4, stone: s.trim }));
        b.at(x * (atticW / 2), body + eh, -d * 0.4, () => {
          lay(b, s.trim).at({ x: 0, z: 0, ry: (x * -Math.PI) / 2 }, () => plate(b, [[0, 0], [1.9, 0], [1.95, 0.5], [1.1, 0.75], [0.55, 1.5], [0.42, up * 0.8], [0, up * 0.86]], 0.8, x * -0.4));
        });
        for (const k of [0.95, pier - 0.6]) b.at(x * (w / 2 + k + 0.4), body + eh + 0.7, -d / 2 - 0.35, () => urn(b, { h: 1.7, stone: s.trim }));
      }
      if (b.lod === 2) return;
      parts.at(b, { x: 0, y: body + eh, z: -d * 0.4 }, () => {
        b.at(0, up + 0.5, 0, () => pediment(b, { w: atticW * 0.64, kind: 'segment', depth: d * 0.4, stone: s.trim, wall: s.wall }));
        if (treasury) clockFace(b, { r: 0.95, y: up * 0.52, z: -0.06 });
        else b.at(0, up * 0.5, -0.04, () => sunburst(b, { r: 1.05, sprays: true, gilded: true, stone: s.trim }));
        if (b.detail) for (const x of [1, -1]) b.at(x * atticW * 0.33, up * 0.72, 0, () => festoon(b, { w: 1.3, stone: s.trim }));
      });
      if (!b.detail) return;
      lay(b, s.trim);
      b.at(0, 0, -d / 2, () => {
        rim(b, outlineOf(w, h, 'round', 14), 0.45, -0.22, 0, true);
        b.at(0, h - 0.3, -0.05, () => b.box(0.7, 1.35, 0.5, { taper: [1.5, 1.2], z: -0.2, skip: 'k' }));
      });
    });
    if (b.lod < 2) b.at(0, body + eh + up + 0.5 + atticW * 0.1, 0, () => urn(b, { h: 2.1, stone: s.trim }));
    // Leaves and fanlight in the middle of the passage.
    const spring = h - w / 2;
    for (const x of [1, -1]) b.at({ x: (x * w) / 2, y: 0.05, ry: x > 0 ? Math.PI - (o.open ?? 0) : o.open ?? 0 }, () => ironLeaf(b, w / 2 - 0.03, spring - 0.3));
    if (b.detail) {
      b.mat('iron-black', '#1d2a26').box(w, 0.12, 0.1, { y: spring - 0.06 });
      for (let i = 1; i < 12; i++) { const a = (i * Math.PI) / 12; b.tube([[0.5 * Math.cos(a), spring + 0.5 * Math.sin(a), 0], [(w / 2) * Math.cos(a), spring + (w / 2) * Math.sin(a), 0]], 0.02, { segments: 3 }); }
      b.mat('gold').at(0, spring + 0.05, 0, () => b.sphere(0.32, { squash: 0.6, segments: 8 }));
    }
    if (!o.open) b.collideBox(w, h, 0.2);
    const L = o.wings ?? 9;
    if (L > 0) for (const x of [1, -1] as const) wing(b, parts, x, half, L, body * 0.62, s);
    for (const z of [1, -1]) b.light([0, 1, z * (d / 2 + 5)], { color: '#ffd9a3', intensity: 520, range: 24, when: 'night', direction: [0, 0.85, -z * 0.6], angle: 0.9 });
  });
}

/** Wall that swings a quarter circle to the front and ends in a pier with an urn. */
function wing(b: ModelBuilderApi, parts: Parts, x: 1 | -1, start: number, length: number, h: number, s: Masonry): void {
  const sweep = 1.25, R = length / sweep, t = 0.9, at = (a: number, y = 0): Vec3 => [x * (start + R * Math.sin(a)), y, -R * (1 - Math.cos(a))], place = (a: number, y = 0): { x: number; y: number; z: number; ry: number } => { const p = at(a); return { x: p[0], y, z: p[2], ry: x * a }; };
  b.at(place(sweep / 2), () => lay(b, s.wall).wall(length, h, t, [], { radius: -R }));
  for (let i = 0; i < 4; i++) b.at(place(((i + 0.5) * sweep) / 4), () => b.collideBox(length / 4 + 0.2, h, t, { z: t / 2 }));
  if (b.lod < 2) {
    const path = Array.from({ length: 9 }, (_, i) => at((sweep * (x > 0 ? 8 - i : i)) / 8));
    lay(b, s.trim);
    for (const [y, k, th] of [[0, 0.12, 0.7], [h, 0.3, 0.45], [h * 0.72, 0.1, 0.2]] as const) b.at(0, y, 0, () => b.sweep([[-t - k, 0], [k, 0], [k, th], [-t - k, th], [-t - k, 0]], path, { capEnds: true }));
  }
  if (b.detail) for (let i = 0; i < 3; i++) parts.at(b, place(((i + 0.5) * sweep) / 3), () => {
    b.at(0, 1.1, 0, () => reliefPanel(b, { w: 1.5, h: h * 0.72 - 1.5, stone: s.trim }));
  });
  parts.at(b, place(sweep), () => {
    lay(b, s.wall).box(1.8, h + 0.9, 1.8, { z: 0.45, skip: 'b' }).collideBox(1.8, h, 1.8, { z: 0.45 });
    if (b.lod === 2) return;
    b.at(0, h + 0.45, 0.45, () => { entablature(b, { plan: [[0.9, -0.9], [-0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]], h: 0.6, kind: 'course', stone: s.trim }); b.at(0, 0.6, 0, () => { pedestal(b, { w: 1, h: 0.6, stone: s.trim }); b.at(0, 0.6, 0, () => urn(b, { h: 1.7, stone: s.trim })); }); });
    b.at(0, 1.2, -0.45, () => reliefPanel(b, { w: 1.1, h: h - 1.8, stone: s.trim }));
  });
}

/** Moorish gate of the university on Beyazıt Square: high horseshoe arch between battlemented towers, two side passages, end pavilions. 44 m wide, passage along z, centred. */
export function universityGate(b: ModelBuilderApi, o: { stone?: Masonry; /** Without the end pavilions. */ short?: boolean } = {}, shared?: Parts): void {
  const s = o.stone ?? MASONRY.beyazit, d = 6, w = 6.2, h = 10.2, side = 3.2, r = 2.5;
  const cap = (plan: readonly Vec2[], y: number, parts: Parts): void => parts.at(b, { x: 0, y, z: 0 }, () => {
    entablature(b, { plan, h: 1, out: 0.5, dentils: true, stone: s.trim });
    b.at(0, 1, 0, () => { if (b.lod < 2) lay(b, s.trim).extrude(plan, 0.05); });
    parts.at(b, { x: 0, y: 1, z: 0 }, () => crestRow(b, { plan, h: 1.1, step: 1.2, stone: s.trim }, parts));
  });
  withParts(b, shared, (parts) => {
    const topY = 15.4, low = 9.6, front = d * 0.48, towerX = w / 2 + r, sideX = towerX + r + side / 2 + 0.5;
    lay(b, s.wall).arch(w, h, d, { shape: 'round', pier: 0.4, top: topY - h });
    parts.at(b, { x: 0, y: topY - 0, z: 0 }, () => cap([[w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]], 0, parts));
    for (const x of [1, -1]) {
      const tower = polygonOutline(8, r).map(([px, pz]): Vec2 => [px, pz]);
      parts.at(b, { x: x * towerX, z: 0 }, () => {
        lay(b, s.wall).extrude(tower, 18, { caps: 'top' }).box(r * 1.6, 18, front * 2 - 0.9, { skip: 'b' }).collideBox(r * 2, 18, d);
        for (const k of [1, -1]) b.box(0.6, 18, front * 2 - 0.02, { x: k * (r * 0.8 - 0.3), skip: 'b' });
        parts.at(b, { x: 0, y: 18, z: 0 }, () => cap(tower, 0, parts));
        if (b.lod < 2) for (const y of [5.6, 12]) b.at(0, y, 0, () => entablature(b, { plan: tower, h: 0.5, kind: 'course', stone: s.trim }));
        for (const ry of [0, Math.PI]) parts.at(b, { x: 0, z: 0, ry }, () => {
          b.at(0, 1, -front, () => reliefPanel(b, { w: 1.3, h: 3.8, stone: s.trim }));
          const high = { kind: 'moorish', w: 0.95, h: 3.3 } as const;
          parts.at(b, { x: 0, z: -front }, () => palaceFront(b, { w: r * 1.6, bays: 1, stone: s, storeys: [{ h: 6.4, course: 0, window: null }, { h: 6, sill: 0.9, course: 0, window: high }, { h: 5.6, sill: 0.8, course: 0, window: high }] }, parts));
        });
      });
      parts.at(b, { x: x * sideX, z: 0 }, () => {
        lay(b, s.wall).arch(side, 5.8, d * 0.72, { shape: 'round', pier: 0.75, top: low - 5.8 });
        for (const k of [1, -1]) b.collideBox(0.75, low, d * 0.72, { x: k * (side / 2 + 0.375) });
        cap([[side / 2 + 0.75, -d * 0.36], [-side / 2 - 0.75, -d * 0.36], [-side / 2 - 0.75, d * 0.36], [side / 2 + 0.75, d * 0.36]], low, parts);
        if (b.detail) for (const ry of [0, Math.PI]) b.at({ ry }, () => { archRing(b, side, side / 2, 5.8 - side / 2, 0.42, -d * 0.36 - 0.05, 13, [s.trim.tint, '#a9604c']); b.at(0, 6.7, -d * 0.36, () => reliefPanel(b, { w: 2.8, h: 1.7, stone: s.trim })); });
      });
      if (o.short) continue;
      parts.at(b, { x: x * (sideX + side / 2 + 0.75 + 4.2), z: 0 }, () => {
        const plan: Vec2[] = [[4.2, -3.4], [-4.2, -3.4], [-4.2, 3.4], [4.2, 3.4]];
        const window = { kind: 'moorish', w: 1.25, h: 2.9 } as const;
        palaceBlock(b, { w: 8.4, d: 6.8, stone: s, crown: 'plain', roof: 'none', front: { bays: 3 }, back: { bays: 3 }, left: { bays: 2 }, right: { bays: 2 }, storeys: [{ h: 5.6, sill: 1.3, course: 0.5, window }, { h: 5.4, sill: 0.9, course: 0, window }] }, parts);
        cap(plan, 11, parts);
      });
    }
    if (b.lod === 2) return;
    for (const ry of [0, Math.PI]) b.at({ ry }, () => {
      archRing(b, w, w / 2, h - w / 2, 0.75, -d / 2 - 0.09, 21, [s.trim.tint, '#a9604c']);
      b.at(0, 0, -d / 2 - 0.05, () => { inscription(b, 5.2, 1.7, { y: 11.6, z: -0.05 }); lay(b, s.trim); if (b.detail) rim(b, outlineOf(5.2, 1.7, 'rect').map(([px, py]): Vec2 => [px, py + 11.6]), 0.24, -0.14, 0); });
      for (const x of [1, -1]) b.at(x * (w / 2 - 0.05), 0, -d / 2 - 0.35, () => classicColumn(b, { h: h - w / 2, order: 'moorish', r: 0.26, shaft: s.shaft, trim: s.trim }));
    });
    for (const x of [1, -1]) b.at({ x: (x * w) / 2, y: 0.05, z: 0.6, ry: x > 0 ? Math.PI / 2 + 0.25 : Math.PI / 2 - 0.25 }, () => ironLeaf(b, w / 2 - 0.05, h - w / 2));
    for (const x of [9, -9]) b.light([x, 1, -9], { color: '#ffd9a3', intensity: 700, range: 30, when: 'night', direction: [-x * 0.04, 0.8, 0.6], angle: 1 });
  });
}

/** Gate of the Grand Vizier's seat (Bâb-ı Âli): marble front with a rounded door under a far-reaching, waving roof. Passage along z, centred. */
export function sublimePorte(b: ModelBuilderApi, o: { w?: number; h?: number; stone?: Masonry } = {}): void {
  const w = o.w ?? 9, h = o.h ?? 6.6, s = o.stone ?? MASONRY.marble, d = 1.8, dw = 3.6, dh = 4.8, span = w + 6, deep = 3.1, n = b.lod === 0 ? 22 : b.lod === 1 ? 10 : 6;
  lay(b, s.wall).arch(dw, dh, d, { shape: 'round', pier: (w - dw) / 2, top: h - dh });
  for (const x of [1, -1]) b.collideBox((w - dw) / 2, h, d, { x: (x * (w + dw)) / 4 });
  // The eave swings up over the door and curls at both ends.
  const y = (x: number): number => { const t = Math.abs(x) / (span / 2); return h + 0.15 + (t < 0.55 ? 0.75 * (1 + Math.cos((t / 0.55) * Math.PI)) : 0.35 * (t - 0.55) / 0.45); };
  for (let i = 0; i < n; i++) {
    const a = span / 2 - (i * span) / n, c = a - span / n, [ya, yc] = [y(a), y(c)];
    for (const z of [1, -1]) {
      const f = (p: Vec3, q: Vec3, u: Vec3, v: Vec3): void => void (z < 0 ? b.quad(p, q, u, v) : b.quad(v, u, q, p)), e = z * deep;
      b.mat('wood-painted', i % 2 ? '#d8c79a' : '#c3a869');
      f([a, ya, 0], [c, yc, 0], [c, yc + 0.1, e], [a, ya + 0.1, e]);
      b.mat('gold');
      f([a, ya + 0.1, e], [c, yc + 0.1, e], [c, yc + 0.34, e], [a, ya + 0.34, e]);
      b.mat('lead');
      f([a, ya + 0.34, e], [c, yc + 0.34, e], [c, yc + 1.35, 0], [a, ya + 1.35, 0]);
    }
  }
  if (b.lod === 2) return;
  for (const ry of [0, Math.PI]) b.at({ ry }, () => b.at(0, 0, -d / 2, () => {
    for (const x of [dw / 2 + 0.55, w / 2 - 0.4]) for (const k of [1, -1]) b.at(k * x, 0, -0.02, () => classicColumn(b, { h: h - 0.6, order: 'composite', r: 0.27, engaged: true, shaft: s.shaft, trim: s.trim }));
    b.at(0, h - 0.6, 0, () => entablature(b, { w, h: 0.6, stone: s.trim }));
    if (!b.detail) return;
    lay(b, s.trim);
    rim(b, outlineOf(dw, dh, 'round', 12), 0.35, -0.16, 0, true);
    b.at(0, h - 1.0, -0.1, () => sunburst(b, { r: 0.45, gilded: true, stone: s.trim }));
    for (const k of [1, -1]) b.at(k * (dw / 2 + (w - dw) / 4 + 0.05), 0, 0, () => {
      // Small wall fountain between the columns.
      b.at(0, 1.6, 0, () => reliefPanel(b, { w: 1.1, h: 2.9, stone: s.trim }));
      b.mat('marble').box(1.1, 0.55, 0.5, { y: 0.35, z: -0.25, skip: 'k' }).mat('brass').cylinder(0.03, 0.16, { y: 1.2, z: -0.12, segments: 6 });
    });
  }));
  b.mat('wood-dark', '#3c5145');
  for (const x of [1, -1]) b.at({ x: (x * dw) / 2, ry: x > 0 ? Math.PI / 2 + 0.2 : Math.PI / 2 - 0.2 }, () => b.box(dw / 2, dh - dw / 2, 0.1, { x: dw / 4 }));
  b.light([0, h - 0.8, -deep * 0.7], { color: '#ffd7a0', intensity: 150, range: 13, when: 'night' });
}
