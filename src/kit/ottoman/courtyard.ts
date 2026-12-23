import type { ModelBuilderApi } from '@contracts';
import { arcade, lantern, type ColumnOptions } from './arcades.ts';
import { littleDome } from './domes.ts';
import { ablutionFountain } from './fountains.ts';
import { type Parts, withParts } from './parts.ts';
import { portal } from './portal.ts';
import { moulding, rectOutline } from './shapes.ts';
import { facade } from './windows.ts';

/** Plan and heights of a colonnaded court. */
export interface CourtyardOptions {
  /** Outer size. */
  width: number;
  depth: number;
  /** Domed bays along the front and along a side, corners included: Süleymaniye 9 x 7. */
  bays: readonly [number, number];
  columnH?: number;
  /** Top of the outer walls. */
  wallH?: number;
  /** The row next to the mosque is higher by this factor. */
  raise?: number;
  /** Height of the front portal; side gates are lower. */
  portalH?: number;
  sideGates?: boolean;
  fountain?: 'classical' | 'baroque' | 'none';
  stone?: string;
  capital?: ColumnOptions['capital'];
}

/** Courtyard with domed arcades on four sides, windowed walls, three gates and a fountain; the mosque joins at z = depth / 2. */
export function courtyard(b: ModelBuilderApi, o: CourtyardOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { width, depth } = o, [nx, nz] = o.bays, bx = width / nx, bz = depth / nz, small = Math.min(bx, bz);
    const columnH = o.columnH ?? small * 0.95, wallH = o.wallH ?? columnH + small * 0.75, raise = o.raise ?? 1, stone = o.stone ?? 'limestone';
    const t = 1.1, W = width / 2, D = depth / 2, r = small * 0.41;
    const line = { capital: o.capital, stone: 'limestone-pale' };
    const inner = { x: W - bx, z: D - bz };
    b.at(0, 0, 0, () => {
      // Arcades that look into the court.
      parts.at(b, { x: 0, z: -inner.z, ry: Math.PI }, () => arcade(b, { ...line, bays: nx - 2, bay: bx, columnH, top: wallH }, parts));
      parts.at(b, { x: 0, z: inner.z }, () => arcade(b, { ...line, bays: nx - 2, bay: bx, columnH: columnH * raise, top: wallH * raise }, parts));
      for (const s of [1, -1]) parts.at(b, { x: s * inner.x, z: 0, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2 }, () => arcade(b, { ...line, bays: nz - 2, bay: bz, columnH, top: wallH, ends: false }, parts));

      // Outer walls with two rows of windows, broken by the portals.
      const portalH = o.portalH ?? wallH * 1.35, pw = Math.min(portalH * 0.72, bx * 1.8), gh = wallH * 1.12, gw = Math.min(gh * 0.72, bz * 1.1);
      const wall = (length: number, bays: number): void => facade(b, {
        length, h: wallH, thickness: t, stone, back: true,
        rows: [
          { kind: 'grille', w: Math.min(1.5, small * 0.26), h: Math.min(2.4, wallH * 0.26), y: 1.1, count: bays },
          { kind: 'lattice', w: Math.min(1.3, small * 0.22), h: Math.min(2.2, wallH * 0.22), y: wallH * 0.6, count: bays },
        ],
      }, parts);
      const pair = (length: number, gap: number, bays: number): void => {
        const l = (length - gap) / 2;
        for (const s of [1, -1]) parts.at(b, { x: s * (gap + l) / 2, z: 0 }, () => wall(l, Math.max(1, Math.round((bays * l) / length))));
      };
      parts.at(b, { x: 0, z: -D }, () => {
        pair(width, pw, nx);
        parts.at(b, { x: 0, z: -1 }, () => portal(b, { w: pw, h: portalH, d: t + 1, open: true, anchor: 'gate.front' }, parts));
      });
      for (const s of [1, -1]) parts.at(b, { x: s * W, z: 0, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => {
        if (o.sideGates === false) wall(depth, nz);
        else {
          pair(depth, gw, nz);
          parts.at(b, { x: 0, z: -0.8 }, () => portal(b, { w: gw, h: gh, d: t + 0.8, open: true, crest: false, anchor: s > 0 ? 'gate.right' : 'gate.left' }, parts));
        }
      });
      b.mat(stone);
      moulding(b, rectOutline(width, depth), wallH - 0.5, 0.8);

      // Roof, ceilings and domes.
      const roof = (w: number, d: number, x: number, z: number, y: number): void => {
        b.mat('lead').box(w, 0.2, d, { x, y, z, skip: b.lod < 2 ? 'b' : 'blrk' });
        if (b.lod < 2) b.mat('plaster', '#d8cdb8').ao(0.6).quad([x - w / 2, y - 0.05, z - d / 2], [x + w / 2, y - 0.05, z - d / 2], [x + w / 2, y - 0.05, z + d / 2], [x - w / 2, y - 0.05, z + d / 2]).ao(1);
      };
      roof(width, bz, 0, -D + bz / 2, wallH);
      roof(width, bz, 0, D - bz / 2, wallH * raise);
      for (const s of [1, -1]) roof(bx, depth - bz * 2, s * (W - bx / 2), 0, wallH);
      if (raise > 1) for (const s of [1, -1]) b.mat(stone).box(1, wallH * raise, bz, { x: s * (W - 0.5), z: D - bz / 2, skip: 'bt' });
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        if (i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
        const x = (i - (nx - 1) / 2) * bx, z = (k - (nz - 1) / 2) * bz, back = k === nz - 1, axis = i === (nx - 1) / 2;
        parts.add(`dome${r.toFixed(2)}${axis}`, { x, y: (back ? wallH * raise : wallH) + 0.15, z }, (p) => littleDome(p, axis ? r * 1.05 : r, { drum: axis ? r * 0.55 : r * 0.24 }));
        if ((i + k) % 4 === 0) lantern(b, x, columnH, z, back ? wallH * raise : wallH);
      }
      // Paving.
      b.mat('marble-grey', '#c3beb2').quad([W, 0.03, -D], [-W, 0.03, -D], [-W, 0.03, D], [W, 0.03, D]);
      if (o.fountain !== 'none') ablutionFountain(b, { r: Math.min(inner.x, inner.z) * 0.24, style: o.fountain ?? 'classical' }, parts);
    });
  });
}

/** Horseshoe courtyard of the Nuruosmaniye: a half ellipse of domed bays; the mosque joins at z = 0, the curve lies towards -Z. */
export function horseshoeCourtyard(b: ModelBuilderApi, o: { width: number; depth: number; bays?: number; columnH?: number; wallH?: number }, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const n = o.bays ?? 12, aisle = o.width * 0.15, columnH = o.columnH ?? 6, wallH = o.wallH ?? 10.5;
    const point = (i: number, inset: number): [number, number] => [(o.width / 2 - inset) * Math.cos((Math.PI * i) / n), -(o.depth - inset) * Math.sin((Math.PI * i) / n)];
    /** Runs `fn` on the chord between two stations, looking away from the court. */
    const chord = (i: number, inset: number, fn: (length: number) => void): void => {
      const [p, q] = [point(i, inset), point(i + 1, inset)], [dx, dz] = [q[0] - p[0], q[1] - p[1]];
      parts.at(b, { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, ry: Math.atan2(dz, -dx) }, () => fn(Math.hypot(dx, dz)));
    };
    b.at(0, 0, 0, () => {
      for (let i = 0; i < n; i++) {
        const gateBay = i === n / 2 || i === n / 2 - 1;
        chord(i, 0, (l) => facade(b, {
          length: l + 0.3, h: wallH, thickness: 1, back: true, stone: 'limestone-pale',
          rows: gateBay ? [] : [{ kind: 'tall', w: 1.5, h: 3, y: 1.2, count: 1 }, { kind: 'tall', w: 1.3, h: 2.4, y: 6.2, count: 1 }],
        }, parts));
        chord(i, aisle, (l) => parts.at(b, { x: 0, z: 0, ry: Math.PI }, () => arcade(b, { bays: 1, bay: Math.round(l * 5) / 5, columnH, top: wallH, capital: 'lozenge', colors: null }, parts)));
        const [a, c, d, e] = [point(i, -0.3), point(i + 1, -0.3), point(i + 1, aisle + 0.4), point(i, aisle + 0.4)];
        b.mat('lead').quad([a[0], wallH, a[1]], [c[0], wallH, c[1]], [d[0], wallH, d[1]], [e[0], wallH, e[1]]);
        if (b.lod < 2) b.mat('plaster', '#d8cdb8').ao(0.6).quad([a[0], wallH - 0.1, a[1]], [e[0], wallH - 0.1, e[1]], [d[0], wallH - 0.1, d[1]], [c[0], wallH - 0.1, c[1]]).ao(1);
        const [mx, mz] = [(point(i, aisle / 2)[0] + point(i + 1, aisle / 2)[0]) / 2, (point(i, aisle / 2)[1] + point(i + 1, aisle / 2)[1]) / 2];
        parts.add('horseshoe-dome', { x: mx, y: wallH, z: mz }, (p) => littleDome(p, aisle * 0.4, { drum: aisle * 0.12 }));
        if (i % 3 === 1) lantern(b, mx, columnH, mz, wallH);
      }
      parts.at(b, { x: 0, z: -o.depth - 0.9 }, () => portal(b, { w: 8, h: wallH * 1.25, d: 2.2, open: false, crest: false, stone: 'limestone-pale', anchor: 'gate.front' }, parts));
      b.mat('marble-grey', '#c3beb2').polygon(Array.from({ length: n + 1 }, (_, i) => [point(i, 0)[0], 0.03, point(i, 0)[1]] as const));
    });
  });
}
