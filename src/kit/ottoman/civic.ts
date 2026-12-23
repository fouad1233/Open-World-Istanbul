import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { leadDome, pointed } from './domes.ts';
import { type Parts, withParts } from './parts.ts';
import { moulding, rectOutline } from './shapes.ts';
import { addWindow } from './windows.ts';

/** Size and storeys of a clock tower. */
export interface ClockTowerOptions {
  /** Total height with the finial. Dolmabahçe 27 m, Tophane 15 m. */
  h?: number;
  w?: number;
  storeys?: number;
  /** Hour shown on the faces, 0..12. */
  hour?: number;
}

/** Clock tower of the 19th century: receding marble storeys with columns, urns, four lit dials and an open lantern. */
export function clockTower(b: ModelBuilderApi, o: ClockTowerOptions = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const h = o.h ?? 27, n = o.storeys ?? 4, w0 = o.w ?? h * 0.3, top = h * 0.86, hour = o.hour ?? 10.15;
    b.at(0, 0, 0, () => {
      b.mat('marble-grey').box(w0 * 1.5, h * 0.03, w0 * 1.5, { skip: 'b' }).box(w0 * 1.25, h * 0.03, w0 * 1.25, { y: h * 0.03, skip: 'b' });
      b.collideBox(w0 * 1.1, top, w0 * 1.1);
      let y = h * 0.06;
      for (let i = 0; i < n; i++) {
        const w = w0 * (1 - i * 0.17), sh = ((top - h * 0.06) / n) * (i === 0 ? 1.12 : 1 - 0.12 / (n - 1)), dial = i === n - 1 || (n > 3 && i === n - 2);
        b.mat('limestone-pale', '#ece5d6').box(w * 0.86, sh, w * 0.86, { y, skip: 'bt' });
        moulding(b, rectOutline(w * 0.86, w * 0.86), y, 0.9);
        moulding(b, rectOutline(w * 0.94, w * 0.94), y + sh - 0.7, 1.1);
        b.mat('limestone-pale').box(w * 1.06, 0.22, w * 1.06, { y: y + sh - 0.12 });
        for (let k = 0; k < 4; k++) parts.at(b, { x: 0, y, z: 0, ry: (k * Math.PI) / 2 }, () => {
          const f = -w * 0.43;
          if (b.lod < 2 && !dial) parts.at(b, { x: 0, z: f }, () => addWindow(b, parts, { kind: 'tall', w: w * 0.24, h: sh * 0.56, reveal: -0.03 }, 0, sh * 0.16));
          if (dial) clockFace(b, { r: Math.min(w * 0.27, sh * 0.3), y: sh * 0.5, z: f - 0.06, hour });
          if (b.lod === 2) return;
          for (const s of [1, -1]) {
            b.mat('marble');
            for (const x of b.detail ? [0.33, 0.43] : [0.43]) b.at(s * w * x, 0.5, f - w * 0.045, () => b.lathe([[w * 0.032, 0], [w * 0.026, 0.3], [w * 0.023, sh - 1.7], [w * 0.036, sh - 1.3]], { segments: b.lod ? 4 : 8, caps: false }));
          }
          if (b.detail) b.mat('marble').at(w * 0.5, sh + 0.1, -w * 0.5, () => b.lathe([[0.1, 0], [0.16, 0.1], [0.07, 0.25], [0.26, 0.6], [0.2, 0.8], [0.05, 0.9], [0, 1.15]], { segments: 6, caps: false }));
        });
        y += sh;
      }
      // Open lantern with a bell-shaped lead cap.
      const w = w0 * (1 - n * 0.17) + w0 * 0.08;
      b.mat('limestone-pale').ring(4, w * 0.34, () => b.box(w * 0.16, h * 0.05, w * 0.16, { y, skip: 'bt' }), { start: Math.PI / 4 });
      b.mat('lead').lathe(([[0, 0], [0.62, 0], [0.6, 0.06], [0.4, 0.2], [0.3, 0.42], [0.14, 0.6], [0.05, 0.85], [0, 1]] as Vec2[]).map(([r, v]): Vec2 => [r * w, y + h * 0.05 + v * (h * 0.95 - y)]), { segments: b.lod ? 8 : 16, caps: false });
      for (const s of [1, -1]) b.light([s * w0, 1, -w0], { color: '#ffdcae', intensity: 500, range: h * 1.2, direction: [-s * 0.3, 1, 0.3], angle: 0.5 });
      b.anchor('door.main', [0, 0, -w0 * 0.8]);
    });
  });
}

/** White dial with roman hour bars and hands, lit after dark; looks to -Z, `y` is its centre. */
export function clockFace(b: ModelBuilderApi, o: { r: number; y?: number; z?: number; hour?: number }): void {
  const { r } = o, hour = o.hour ?? 10.15;
  b.at({ y: o.y ?? 0, z: o.z ?? 0 }, () => {
    const disc = (R: number, z: number): void => void b.polygon(Array.from({ length: b.lod ? 10 : 24 }, (_, i): Vec3 => [-R * Math.cos((i / (b.lod ? 10 : 24)) * Math.PI * 2), R * Math.sin((i / (b.lod ? 10 : 24)) * Math.PI * 2), z]));
    b.mat('gold');
    disc(r * 1.14, -0.02);
    b.mat('glass-lit', '#efe6cf');
    disc(r, -0.04);
    if (b.lod > 0) return;
    b.mat('black');
    for (let i = 0; i < 12; i++) b.at({ rz: (i * Math.PI) / 6 }, () => void b.box(r * (i % 3 ? 0.035 : 0.07), r * 0.18, 0.01, { y: r * 0.74, z: -0.05, skip: 'k' }));
    const hand = (turn: number, l: number, t: number): void => void b.at({ rz: turn, z: -0.065 }, () => b.box(t, l, 0.012, { y: -l * 0.15, skip: 'k' }));
    hand((hour / 12) * Math.PI * 2, r * 0.62, r * 0.07);
    hand((hour % 1) * Math.PI * 2, r * 0.92, r * 0.045);
  });
}

/** Length, tiers and decay of an aqueduct. */
export interface AqueductOptions {
  length: number;
  /** Height of the crest. Default 26 m, two tiers. */
  h?: number;
  tiers?: 1 | 2;
  /** Pier to pier. Default 7.7 m: 4 m arches on 3.7 m piers. */
  bay?: number;
  thickness?: number;
  /** Ruined ends: the crest falls away over this length. */
  ruin?: number;
}

/** Aqueduct in the manner of Valens: massive piers, two tiers of arches, weathered crest. Along x, centred. */
export function aqueduct(b: ModelBuilderApi, o: AqueductOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { length } = o, h = o.h ?? 26, tiers = o.tiers ?? 2, n = Math.max(1, Math.round(length / (o.bay ?? 7.7))), bay = length / n, t = o.thickness ?? 5.6, w = bay * 0.52, pier = bay - w;
    const low = tiers === 2 ? h * 0.56 : h - 2;
    b.at(0, 0, 0, () => {
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * bay;
        const block = (key: string, y: number, height: number, depth: number, top: number, span: number, mat: string): void => parts.add(`aq${key}${bay.toFixed(1)},${height.toFixed(1)}`, { x, y, z: 0 }, (p) => {
          p.mat(mat).arch(span, height - top, depth, { shape: 'round', pier: (bay - span) / 2, top });
          if (!p.detail) return;
          // Brick ring over the opening on both faces.
          p.mat('brick-old');
          const r = span / 2, m = 12;
          for (const s of [1, -1]) p.at({ y: height - top - r, ry: s > 0 ? 0 : Math.PI }, () => {
            for (let k = 0; k < m; k++) {
              const [a0, a1] = [(Math.PI * k) / m, (Math.PI * (k + 1)) / m], q = (R: number, a: number): Vec3 => [R * Math.cos(a), R * Math.sin(a), -depth / 2 - 0.04];
              p.quad(q(r + 0.6, a0), q(r, a0), q(r, a1), q(r + 0.6, a1));
            }
          });
        });
        block('low', 0, low, t, tiers === 2 ? low * 0.12 : 1.6, w, 'ashlar-rough');
        if (tiers === 2) block('high', low, h - low, t * 0.8, (h - low) * 0.26, w * 1.12, 'limestone');
        b.collideBox(pier, low, t, { x: x - bay / 2 });
        b.collideBox(bay, h - low * 0.85, t, { x, y: low * 0.85 });
      }
      b.collideBox(pier, low, t, { x: length / 2 });
      b.mat('ashlar-rough');
      if (tiers === 2) moulding(b, rectOutline(length, t), low - 0.4, 0.7);
      moulding(b, rectOutline(length, t * (tiers === 2 ? 0.8 : 1)), h - 0.5, 0.7);
      if (b.lod < 2) {
        // Water channel and grown-over crest.
        b.mat('rubble-wall').box(length, 0.7, t * 0.5, { y: h, skip: 'b', taper: [1, 0.7] });
        for (let i = 0; i < n * 2; i++) b.mat('hedge', '#6b7a45').at({ x: b.random(-length / 2, length / 2), y: h + 0.4, z: b.random(-1, 1) }, () => void b.sphere(b.random(0.3, 0.8), { segments: 6, squash: 0.6 }));
      }
    });
  });
}

/** Free-standing prayer platform of a park or square: low marble terrace with a small mihrab stone. */
export function openAirPrayerPlace(b: ModelBuilderApi, o: { size?: number } = {}): void {
  const s = o.size ?? 7;
  b.at(0, 0, 0, () => {
    b.mat('marble').box(s, 0.5, s, { skip: 'b', bevel: 0.04 }).collideBox(s, 0.5, s);
    b.mat('marble-grey').box(2, 0.25, 0.8, { z: -s / 2 - 0.35, skip: 'b' });
    b.at(0, 0.5, s / 2 - 0.4, () => {
      b.mat('marble').box(1.7, 2.7, 0.5, { skip: 'b' }).collideBox(1.7, 2.7, 0.5);
      if (b.detail) b.mat('marble', '#b9b19f').ao(0.7).polygon(pointed(0.9, 1.9).map(([x, y]): Vec3 => [x, y + 0.2, -0.27]));
      b.at(0, 2.7, 0, () => leadDome(b, { r: 0.5, segments: 10, alem: 0.5 }));
    });
  });
}
