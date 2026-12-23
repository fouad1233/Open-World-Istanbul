import type { ModelBuilderApi, Vec2 } from '@contracts';
import { arcade, portico } from './arcades.ts';
import { drum, leadDome, littleDome } from './domes.ts';
import { ablutionFountain, wellHead } from './fountains.ts';
import { type Parts, withParts } from './parts.ts';
import { inscription, portal, woodenDoor } from './portal.ts';
import { moulding, polygonOutline, rectOutline } from './shapes.ts';
import { facade } from './windows.ts';

/** Plan of a tomb. */
export interface TombOptions { r?: number; h?: number; sides?: 4 | 6 | 8; portico?: boolean; style?: 'classical' | 'baroque' }

/** Octagonal tomb of a sultan or vizier: two rows of windows, cornice, dome, small porch. `r` = distance to the walls. */
export function tomb(b: ModelBuilderApi, o: TombOptions = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const r = o.r ?? 5, sides = o.sides ?? 8, h = o.h ?? r * 1.45, side = 2 * r * Math.tan(Math.PI / sides), tall = o.style === 'baroque';
    b.at(0, 0, 0, () => {
      parts.ring(b, sides, r, (i) => facade(b, {
        length: side, h, thickness: 0.7, stone: 'limestone-pale', collide: false,
        rows: [
          { kind: tall ? 'tall' : 'grille', w: Math.min(1.4, side * 0.34), h: h * 0.27, y: h * 0.12, count: sides === 4 ? 3 : 1, skip: () => i === 0 },
          { kind: tall ? 'tall' : 'lattice', w: Math.min(1.3, side * 0.32), h: h * 0.25, y: h * 0.58, count: sides === 4 ? 3 : 1 },
        ],
      }, parts));
      b.collideCylinder(r * 1.03, h);
      b.mat('limestone-pale');
      const rim = polygonOutline(sides, r);
      moulding(b, rim, h - 0.55, 0.9);
      if (b.detail) {
        b.mat('marble').ring(sides, r / Math.cos(Math.PI / sides), () => b.cylinder(0.16, h * 0.9, { segments: 6, caps: false }), { start: Math.PI / 2 + Math.PI / sides });
        moulding(b, rim, h * 0.47, 0.5);
      }
      b.mat('lead').cylinder(r, 0.15, { y: h - 0.05, segments: sides, flat: true });
      parts.at(b, { x: 0, y: h, z: 0 }, () => drum(b, { r: r * 0.86, h: r * 0.2, windows: 8, blind: () => r < 6, buttresses: false }, parts));
      b.at(0, h + r * 0.2, 0, () => leadDome(b, { r: r * 0.9, rise: r * 0.76, segments: 32 }));
      if (o.portico !== false) parts.at(b, { x: 0, z: -r - r * 0.55 }, () => portico(b, { bays: 3, bay: r * 0.52, depth: r * 0.55, columnH: h * 0.5, roof: 'shed' }, parts));
      parts.at(b, { x: 0, z: -r - 0.03 }, () => {
        woodenDoor(b, 1.5, 2.5);
        inscription(b, 1.9, 0.45, { y: 2.8, z: -0.02 });
      });
      b.anchor('door.main', [0, 0, -r - 0.8]);
    });
  });
}

/** Plan of a madrasa. */
export interface CloisterOptions {
  width?: number;
  depth?: number;
  /** Lecture hall with a bigger dome at the back. */
  hall?: boolean;
  chimneys?: boolean;
  stone?: string;
}

/** Madrasa: domed cells with chimneys around an arcaded court, lecture hall opposite the gate. */
export function madrasa(b: ModelBuilderApi, o: CloisterOptions = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const width = o.width ?? 34, depth = o.depth ?? 30, cell = 4.6, walk = 3, h = 5.4, stone = o.stone ?? 'limestone';
    const nx = Math.max(3, Math.round(width / cell)), nz = Math.max(3, Math.round(depth / cell)), px = width / nx, pz = depth / nz, r = Math.min(px, pz) * 0.41;
    const ix = width / 2 - cell - walk, iz = depth / 2 - cell - walk;
    b.at(0, 0, 0, () => {
      for (const [k, length, off, n] of [[0, width, depth / 2, nx], [1, depth, width / 2, nz], [2, width, depth / 2, nx], [3, depth, width / 2, nz]] as const) {
        const a = (k * Math.PI) / 2;
        parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => {
          const rows = [{ kind: 'grille', w: 1, h: 1.5, y: 1.4, count: n }, { kind: 'lattice', w: 0.7, h: 1, y: 3.9, count: n }] as const;
          if (k !== 0) return facade(b, { length, h, thickness: 0.8, stone, rows }, parts);
          const l = (length - 4) / 2, side = rows.map((row) => ({ ...row, count: Math.max(1, Math.round((n * l) / length)) }));
          for (const s of [1, -1]) parts.at(b, { x: s * (2 + l / 2), z: 0 }, () => facade(b, { length: l, h, thickness: 0.8, stone, rows: side }, parts));
          parts.at(b, { x: 0, z: -0.5 }, () => portal(b, { w: 4, h: h * 1.3, d: cell + 0.5, open: true, crest: false, anchor: 'gate.front' }, parts));
        });
        // Inner wall of the cells with doors, and the walk in front of it.
        const out = (k % 2 ? width : depth) / 2, len = (k % 2 ? depth : width) - cell * 2;
        parts.at(b, { x: -(out - cell) * Math.sin(a), z: -(out - cell) * Math.cos(a), ry: a + Math.PI }, () => {
          const m = n - 2, gap = k === 0;
          for (const [x, l] of gap ? [[2 + (len / 2 - 2) / 2, len / 2 - 2], [-2 - (len / 2 - 2) / 2, len / 2 - 2]] as const : [[0, len]] as const) parts.at(b, { x, z: 0 }, () => {
            const q = Math.max(1, Math.round((m * l) / len));
            b.mat(stone).box(l, h, 0.5, { z: 0.25, skip: 'bk' }).collideBox(l, h, 0.5, { z: 0.25 });
            for (let i = 0; i < q; i++) parts.add('cell-door', { x: (i - (q - 1) / 2) * (l / q), z: 0 }, (p) => p.mat('wood-dark').box(1, 2, 0.08, { skip: 'bk' }).mat('marble').box(1.3, 0.2, 0.14, { y: 2, skip: 'k' }).mat('stained-glass', '#6d5a3a').quad([0.35, 2.8, -0.03], [-0.35, 2.8, -0.03], [-0.35, 3.6, -0.03], [0.35, 3.6, -0.03]));
          });
        });
        const run = (k % 2 ? iz : ix) * 2, bays = Math.max(2, Math.round(run / 3.6)), inner = k % 2 ? ix : iz;
        parts.at(b, { x: -inner * Math.sin(a), z: -inner * Math.cos(a), ry: a + Math.PI }, () => arcade(b, { bays, bay: run / bays, columnH: 3, top: h - 0.4, depth: 0.55, ends: k % 2 === 0 }, parts));
      }
      // Roof ring and domes.
      const ring = cell + walk + 0.3;
      b.mat('lead').box(width, 0.2, ring, { y: h, z: -depth / 2 + ring / 2 }).box(width, 0.2, ring, { y: h, z: depth / 2 - ring / 2 });
      for (const s of [1, -1]) b.box(ring, 0.2, depth - ring * 2, { x: s * (width / 2 - ring / 2), y: h });
      b.mat(stone);
      moulding(b, rectOutline(width, depth), h - 0.4, 0.7);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        if (i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
        if ((o.hall !== false && k === nz - 1 && Math.abs(i - (nx - 1) / 2) <= 1) || (k === 0 && Math.abs(i - (nx - 1) / 2) < 0.6)) continue;
        const x = (i - (nx - 1) / 2) * px, z = (k - (nz - 1) / 2) * pz;
        parts.add(`cell${r.toFixed(2)}`, { x, y: h + 0.1, z }, (p) => littleDome(p, r, { alem: false }));
        if (o.chimneys !== false && b.lod < 2) parts.add('chimney', { x: x + Math.sign(x || 1) * px * 0.34, y: h, z: z + Math.sign(z || 1) * pz * 0.34 }, (p) => chimney(p, { h: 2.4, r: 0.32 }));
      }
      if (o.hall !== false) parts.at(b, { x: 0, y: 0, z: depth / 2 - 4.4 }, () => {
        b.mat(stone).box(9.4, h * 1.55, 9.4, { skip: 'b' });
        moulding(b, rectOutline(9.4, 9.4), h * 1.55 - 0.4, 0.7);
        parts.at(b, { x: 0, y: h * 1.55, z: 0 }, () => drum(b, { r: 4.3, h: 1.2, windows: 8, buttresses: false }, parts));
        b.at(0, h * 1.55 + 1.2, 0, () => leadDome(b, { r: 4.4, rise: 3.5, segments: 32 }));
      });
      b.mat('plaza-stone').quad([width / 2 - 1, 0.03, -depth / 2 + 1], [-width / 2 + 1, 0.03, -depth / 2 + 1], [-width / 2 + 1, 0.03, depth / 2 - 1], [width / 2 - 1, 0.03, depth / 2 - 1]);
      ablutionFountain(b, { r: 2.2, sides: 6 }, parts);
    });
  });
}

/** Library: one domed reading room raised on a basement, with a porch and outside steps. */
export function library(b: ModelBuilderApi, o: { size?: number } = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const s = o.size ?? 9, h = s * 0.72, foot = 1.6;
    b.at(0, 0, 0, () => {
      b.mat('limestone').box(s + 0.6, foot, s + 0.6, { skip: 'b' }).collideBox(s + 0.6, foot, s + 0.6);
      parts.at(b, { x: 0, y: foot, z: 0 }, () => {
        for (let k = 0; k < 4; k++) parts.at(b, { x: (-s / 2) * Math.sin((k * Math.PI) / 2), z: (-s / 2) * Math.cos((k * Math.PI) / 2), ry: (k * Math.PI) / 2 }, () => facade(b, {
          length: s, h, thickness: 0.8, stone: k === 0 ? 'marble' : 'limestone-pale',
          rows: [{ kind: 'grille', w: 1.2, h: 2, y: 0.8, count: 3, skip: (i) => k === 0 && i === 1 }, { kind: 'lattice', w: 1.1, h: 1.6, y: h * 0.62, count: 3 }],
        }, parts));
        b.mat('limestone-pale');
        moulding(b, rectOutline(s, s), h - 0.5, 0.8);
        b.mat('lead').box(s - 0.2, 0.2, s - 0.2, { y: h - 0.05, skip: 'b' });
        parts.at(b, { x: 0, y: h, z: 0 }, () => drum(b, { r: s * 0.44, h: 1.1, windows: 12, buttresses: false }, parts));
        b.at(0, h + 1.1, 0, () => leadDome(b, { r: s * 0.45, rise: s * 0.36, segments: 36 }));
        for (const x of [1, -1]) for (const z of [1, -1]) parts.add('lib-corner', { x: x * s * 0.42, y: h, z: z * s * 0.42 }, (p) => littleDome(p, s * 0.09, { drum: 0.5 }));
        parts.at(b, { x: 0, z: -s / 2 - 2.6 }, () => portico(b, { bays: 3, bay: s / 3.3, depth: 2.6, columnH: h * 0.5 }, parts));
        woodenDoor(b, 1.4, 2.4, -s / 2 - 0.05);
      });
      b.mat('marble-grey').at({ z: -s / 2 - 2.6 - 2.9 }, () => void b.solid(() => b.stairs(2.6, foot / 9, 0.32, 9)));
      b.mat('limestone').box(s * 0.92, foot, 2.9, { z: -s / 2 - 1.4, skip: 'b' }).collideBox(s * 0.92, foot, 2.9, { z: -s / 2 - 1.4 });
      b.anchor('door.main', [0, foot, -s / 2 - 0.8]);
    });
  });
}

/** Ottoman chimney: tapering stack with smoke slots under a pointed lead or stone cap. */
export function chimney(b: ModelBuilderApi, o: { h?: number; r?: number } = {}): void {
  const h = o.h ?? 4, r = o.r ?? 0.5;
  b.at(0, 0, 0, () => {
    b.mat('limestone', '#d9cdb4').cylinder(r, h * 0.72, { top: r * 0.8, segments: b.lod ? 5 : 8, flat: true, caps: false });
    if (b.detail) {
      b.cylinder(r * 1.02, h * 0.04, { y: h * 0.7, segments: 8, flat: true }).cylinder(r * 0.78, h * 0.12, { y: h * 0.74, segments: 8, flat: true, caps: false });
      b.mat('black').ring(4, r * 0.74, () => b.quad([r * 0.16, h * 0.755, -0.02], [-r * 0.16, h * 0.755, -0.02], [-r * 0.16, h * 0.845, -0.02], [r * 0.16, h * 0.845, -0.02]));
    }
    b.mat('lead').cone(r * 0.98, h * 0.16, { y: h * (b.lod ? 0.72 : 0.86), segments: b.lod ? 5 : 8, flat: true });
  });
}

/** Soup kitchen: kitchen row under domes, each with a tall chimney. Length along x. */
export function soupKitchen(b: ModelBuilderApi, o: { units?: number; unit?: number } = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const n = o.units ?? 4, u = o.unit ?? 7, h = 6.2, l = n * u;
    b.at(0, 0, 0, () => {
      for (const k of [0, 1]) parts.at(b, { x: 0, z: k ? u / 2 : -u / 2, ry: k * Math.PI }, () => facade(b, {
        length: l, h, thickness: 0.9, rows: [{ kind: 'grille', w: 1.3, h: 1.9, y: 1.3, count: n * 2 }], doors: k ? [] : [{ x: 0, w: 2, h: 2.9 }],
      }, parts));
      for (const s of [1, -1]) parts.at(b, { x: s * l / 2, z: 0, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => facade(b, { length: u, h, thickness: 0.9, rows: [{ kind: 'grille', w: 1.3, h: 1.9, y: 1.3, count: 2 }] }, parts));
      b.mat('limestone');
      moulding(b, rectOutline(l, u), h - 0.45, 0.7);
      b.mat('lead').box(l, 0.2, u, { y: h, skip: 'b' });
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * u;
        parts.add(`kitchen${u}`, { x, y: h + 0.1, z: 0 }, (p) => littleDome(p, u * 0.42, { drum: 0.9 }));
        parts.add('kitchen-chimney', { x: x + u * 0.5 - (i === n - 1 ? 1 : 0), y: h, z: u * 0.36 }, (p) => chimney(p, { h: 6, r: 0.7 }));
      }
      b.anchor('door.main', [0, 0, -u / 2 - 0.6]);
    });
  });
}

/** Dome pierced by rows of bottle-glass eyes that glow at night, with a small lantern; the roof of every bath. */
export function bottleGlassDome(b: ModelBuilderApi, o: { r: number; rise?: number; lantern?: boolean }): void {
  const { r } = o, rise = o.rise ?? r * 0.72;
  b.at(0, 0, 0, () => {
    leadDome(b, { r, rise, ribs: 0, alem: o.lantern === false ? undefined : 0 });
    if (b.lod === 2) return;
    const R = (r * r + rise * rise) / (2 * rise);
    const eyes: Array<{ a: number; t: number }> = [];
    for (const [t, n] of [[0.32, 6], [0.52, 12], [0.7, 12]] as const) for (let i = 0; i < n; i++) eyes.push({ a: ((i + (n > 6 ? 0.5 : 0)) / n) * Math.PI * 2, t: t * Math.asin(Math.min(1, r / R)) });
    for (const { a, t } of eyes) b.at({ x: R * Math.sin(t) * Math.cos(a), y: rise - R + R * Math.cos(t), z: -R * Math.sin(t) * Math.sin(a), ry: a - Math.PI / 2 }, () => b.at({ rx: -t }, () => {
      const q = Math.min(0.24, r * 0.05);
      if (b.detail) b.mat('lead-dark').cylinder(q * 1.5, q * 0.4, { segments: 6, caps: false });
      b.mat('glass-lit', '#8fae9c').lathe([[q * 1.1, q * 0.3], [q * 0.8, q * 0.9], [0, q * 1.2]], { segments: 6, caps: false });
    }));
    if (o.lantern !== false) b.at(0, rise - 0.1, 0, () => {
      b.mat('limestone-pale').cylinder(r * 0.17, r * 0.24, { segments: 8, flat: true, caps: false });
      if (b.detail) b.mat('glass-lit', '#7d6a45').ring(8, r * 0.158, () => b.quad([r * 0.04, r * 0.05, -0.02], [-r * 0.04, r * 0.05, -0.02], [-r * 0.04, r * 0.19, -0.02], [r * 0.04, r * 0.19, -0.02]));
      b.at(0, r * 0.24, 0, () => leadDome(b, { r: r * 0.2, rise: r * 0.16, segments: 12, alem: r * 0.18 }));
    });
  });
}

/** Turkish bath: domed cold room with a big lantern dome, warm and hot rooms with bottle-glass domes behind it. */
export function hammam(b: ModelBuilderApi, o: { width?: number } = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const w = o.width ?? 14, h = w * 0.62, hot = w * 0.92, low = h * 0.66, mid = w * 0.36, total = w + mid + hot, z0 = -total / 2;
    b.at(0, 0, 0, () => {
      const block = (width: number, d: number, top: number, z: number): void => {
        b.mat('ashlar-rough', '#b3a68b').box(width, top, d, { z, skip: 'b' }).collideBox(width, top, d, { z });
        moulding(b, rectOutline(width, d).map(([x, y]): Vec2 => [x, y + z]), top - 0.4, 0.6);
        b.mat('lead').box(width - 0.3, 0.15, d - 0.3, { y: top - 0.02, z, skip: 'b' });
      };
      block(w, w, h, z0 + w / 2);
      block(w * 0.86, mid, low * 0.9, z0 + w + mid / 2);
      block(hot, hot, low, z0 + w + mid + hot / 2);
      parts.at(b, { x: 0, y: h, z: z0 + w / 2 }, () => drum(b, { r: w * 0.41, h: w * 0.09, windows: 12, buttresses: false }, parts));
      b.at(0, h + w * 0.09, z0 + w / 2, () => bottleGlassDome(b, { r: w * 0.42 }));
      for (const x of [-1, 0, 1]) b.at(x * w * 0.28, low * 0.9, z0 + w + mid / 2, () => bottleGlassDome(b, { r: w * 0.13, lantern: false }));
      b.at(0, low, z0 + w + mid + hot / 2, () => bottleGlassDome(b, { r: hot * 0.3 }));
      for (const x of [1, -1]) for (const z of [1, -1]) b.at(x * hot * 0.36, low, z0 + w + mid + hot / 2 + z * hot * 0.36, () => bottleGlassDome(b, { r: hot * 0.11, lantern: false }));
      b.at(hot * 0.42, low * 0.6, -z0 - 1, () => chimney(b, { h: low * 1.2, r: 0.6 }));
      parts.at(b, { x: 0, z: z0 - 0.7 }, () => portal(b, { w: w * 0.36, h: h * 0.82, d: 0.9, crest: false, anchor: 'door.main' }, parts));
      if (b.lod < 2) for (const s of [1, -1]) parts.at(b, { x: 0, z: z0 }, () => {
        b.mat('stained-glass', '#6d5a3a').at(s * w * 0.33, h * 0.55, -0.03, () => b.polygon([[0.5, 0, 0], [-0.5, 0, 0], [-0.5, 1.1, 0], [0, 1.6, 0], [0.5, 1.1, 0]]));
      });
    });
  });
}

/** Plan and roof of a han. */
export interface HanOptions { width?: number; depth?: number; h?: number; roof?: 'domes' | 'tiles' }

/** Two-storey han: windowed brick-and-stone front with a deep gate, arcaded galleries on two floors around a court with a well. */
export function han(b: ModelBuilderApi, o: HanOptions = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const width = o.width ?? 36, depth = o.depth ?? 32, h = o.h ?? 9.4, half = h / 2, room = 5.2, walk = 2.8, inner = { x: width / 2 - room - walk, z: depth / 2 - room - walk }, brick = 'brick-byzantine';
    b.at(0, 0, 0, () => {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, length = k % 2 ? depth : width, off = (k % 2 ? width : depth) / 2, n = Math.max(3, Math.round(length / 4));
        parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => {
          const wall = (l: number, count: number): void => facade(b, { length: l, h, thickness: 0.9, stone: brick, rows: [{ kind: 'grille', w: 1, h: 1.2, y: 2, count }, { kind: 'grille', w: 1.1, h: 1.7, y: half + 1, count }] }, parts);
          if (k) return wall(length, n);
          const l = (length - 5) / 2;
          for (const s of [1, -1]) parts.at(b, { x: s * (2.5 + l / 2), z: 0 }, () => wall(l, Math.max(1, Math.round(n * 0.42))));
          b.mat('limestone').arch(3.2, 4.4, room + 0.6, { z: room / 2 - 0.3, shape: 'pointed', pier: 0.9, top: h - 4.4 });
          for (const s of [1, -1]) b.collideBox(0.9, h, room, { x: s * 2.05, z: room / 2 });
          inscription(b, 2.6, 0.6, { y: 5, z: -0.64 });
          b.anchor('gate.front', [0, 0, -1]);
        });
        // Galleries: two storeys of arches in front of shop doors.
        const run = (k % 2 ? inner.z : inner.x) * 2, bays = Math.max(2, Math.round(run / 3.4)), at = k % 2 ? inner.x : inner.z, back = at + walk, len = run + walk * 2;
        parts.at(b, { x: -at * Math.sin(a), z: -at * Math.cos(a), ry: a + Math.PI }, () => {
          for (const y of [0, half]) parts.at(b, { x: 0, y, z: 0 }, () => arcade(b, { bays, bay: run / bays, columnH: half * 0.6, top: half, depth: 0.6, ends: k % 2 === 0, stone: 'limestone', colors: ['#e2d6bf', '#a5553d'], tieRods: false }, parts));
          b.mat('limestone').box(run, 0.25, walk, { y: half - 0.12, z: walk / 2 });
        });
        parts.at(b, { x: -back * Math.sin(a), z: -back * Math.cos(a), ry: a + Math.PI }, () => {
          const hole = k === 0 ? 3.2 : 0, l = (len - hole) / 2;
          for (const s of [1, -1]) {
            b.mat(brick).box(l, half, 0.4, { x: s * (hole / 2 + l / 2), z: 0.2, skip: 'bk' }).collideBox(l, half, 0.4, { x: s * (hole / 2 + l / 2), z: 0.2 });
          }
          b.box(len, half, 0.4, { y: half, z: 0.2, skip: 'bk' });
          for (const y of [0, half]) for (let i = 0; i < bays; i++) if (y || !hole || Math.abs(i - (bays - 1) / 2) > 0.8) parts.add('shop-door', { x: (i - (bays - 1) / 2) * (run / bays), y, z: 0 }, (p) => p.mat('wood-dark').box(1.3, 2.3, 0.08, { skip: 'bk' }).mat('window').quad([1.35, 1, -0.03], [0.8, 1, -0.03], [0.8, 2.2, -0.03], [1.35, 2.2, -0.03]));
        });
      }
      const ring = room + walk + 0.2;
      if (o.roof === 'tiles') {
        for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
          const [L, D] = k % 2 ? [depth / 2, width / 2] : [width / 2, depth / 2], y = h + ring * 0.24, m = D - ring / 2;
          b.mat('roof-tile-old').quad([L + 0.4, h - 0.1, -D - 0.4], [-L - 0.4, h - 0.1, -D - 0.4], [-L + ring / 2, y, -m], [L - ring / 2, y, -m]).quad([-L + ring, h - 0.1, -D + ring], [L - ring, h - 0.1, -D + ring], [L - ring / 2, y, -m], [-L + ring / 2, y, -m]);
        });
      } else {
        b.mat('lead').box(width, 0.2, ring, { y: h, z: -depth / 2 + ring / 2 }).box(width, 0.2, ring, { y: h, z: depth / 2 - ring / 2 });
        for (const s of [1, -1]) b.box(ring, 0.2, depth - ring * 2, { x: s * (width / 2 - ring / 2), y: h });
        const nx = Math.round(width / 4.4), nz = Math.round(depth / 4.4);
        for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (i === 0 || k === 0 || i === nx - 1 || k === nz - 1) parts.add('han-dome', { x: (i - (nx - 1) / 2) * (width / nx), y: h + 0.1, z: (k - (nz - 1) / 2) * (depth / nz) }, (p) => littleDome(p, 1.75, { alem: false }));
      }
      b.mat('limestone');
      moulding(b, rectOutline(width, depth), h - 0.4, 0.7);
      b.mat('cobble').quad([width / 2 - 1, 0.03, -depth / 2], [-width / 2 + 1, 0.03, -depth / 2], [-width / 2 + 1, 0.03, depth / 2 - 1], [width / 2 - 1, 0.03, depth / 2 - 1]);
      b.at(inner.x * 0.4, 0.03, inner.z * 0.3, () => wellHead(b, 0.8));
      for (const s of [1, -1]) b.light([s * inner.x * 0.7, half * 0.8, 0], { intensity: 110, range: 16 });
    });
  });
}

/** Area and kind of a bazaar roof. */
export interface BazaarRoofOptions {
  width: number;
  depth: number;
  /** Size of one domed bay. */
  bay?: number;
  /** `domes` for the old lead-covered bedesten, `vaults` for tiled streets of shops. */
  kind?: 'domes' | 'vaults';
}

/** Roofscape of a covered bazaar, to be set on walls: rows of little domes, or tiled vaults with skylights and lanterns. y = 0 is the wall top. */
export function bazaarRoof(b: ModelBuilderApi, o: BazaarRoofOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { width, depth } = o, bay = o.bay ?? (o.kind === 'vaults' ? 7 : 6), nx = Math.max(1, Math.round(width / bay)), nz = Math.max(1, Math.round(depth / bay)), px = width / nx, pz = depth / nz;
    b.at(0, 0, 0, () => {
      if (o.kind === 'vaults') {
        for (let i = 0; i < nx; i++) {
          const x = (i - (nx - 1) / 2) * px;
          b.mat('roof-tile-old', ['#8d5442', '#9a5c45', '#7f4d3e'][i % 3]).at(x, 0, 0, () => b.roof('gable', px, depth, px * 0.24, { overhang: 0.02 }));
          if (b.lod < 2) for (let k = 0; k < nz; k++) {
            const z = (k - (nz - 1) / 2) * pz;
            if (k % 4 === 1) parts.add('lantern-dome', { x, y: px * 0.18, z }, (p) => bottleGlassDome(p, { r: px * 0.22, lantern: true }));
            else for (const s of [1, -1]) parts.add(`skylight${s}`, { x: x + s * px * 0.26, y: px * 0.115, z }, (p) => p.at({ rz: -s * 0.45 }, () => void p.mat('metal-painted', '#7a746b').box(0.9, 0.24, 1.3, { skip: 'b' }).mat('glass-lit', '#6c7f82').box(0.74, 0.03, 1.12, { y: 0.23, skip: 'b' })));
          }
        }
      } else {
        b.mat('lead').box(width, 0.25, depth, { skip: 'b' });
        for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) parts.add(`bazaar${px.toFixed(1)}`, { x: (i - (nx - 1) / 2) * px, y: 0.2, z: (k - (nz - 1) / 2) * pz }, (p) => littleDome(p, Math.min(px, pz) * 0.42, { alem: false }));
      }
    });
  });
}
