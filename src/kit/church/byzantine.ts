import type { ModelBuilderApi, Vec3 } from '@contracts';
import { leadDome, minaret, type MinaretStyle } from '../ottoman/index.ts';
import { cross, type CrossStyle } from './details.ts';
import { archFrame, barrelRoof, bays, face, faces, openingPoints, type Surface, SURF, use } from './shapes.ts';
import { archDoor, archWindow } from './windows.ts';

/** Recessed masonry courses of a Byzantine wall: a block of brick with stone bands, standing on y. */
export function bandedBlock(b: ModelBuilderApi, w: number, h: number, d: number, opts: { x?: number; y?: number; z?: number; brick?: Surface; stone?: Surface; course?: number; solid?: boolean } = {}): void {
  const { x = 0, y = 0, z = 0 } = opts, brick = opts.brick ?? SURF.brick;
  if (opts.solid !== false) b.collideBox(w, h, d, { x, y, z });
  if (b.lod === 2) return void use(b, brick).box(w, h, d, { x, y, z, skip: 'b' });
  const course = (opts.course ?? 1.25) * (b.lod ? 2 : 1), stripe = course * 0.28;
  for (let at = 0; at < h - 0.01; at += course) {
    const low = Math.min(course - stripe, h - at), high = Math.min(stripe, h - at - low);
    const last = at + course >= h - 0.01;
    use(b, brick).box(w, low, d, { x, y: y + at, z, skip: last && high <= 0 ? 'b' : 'tb' });
    if (high > 0.01) use(b, opts.stone ?? SURF.stone).box(w + 0.02, high, d + 0.02, { x, y: y + at + low, z, skip: last ? 'b' : 'tb' });
  }
}

/** Blind niche: two stepped brick arches round a shaded panel, on a wall face. */
export function blindNiche(b: ModelBuilderApi, w: number, h: number, x = 0, y = 0, z = 0): void {
  if (b.lod === 2) return;
  b.mat('brick-old', '#73493a');
  face(b, openingPoints(w * 0.72, h - w * 0.14, 'round', b.lod ? 4 : 8), x, y, z - 0.04);
  use(b, SURF.brick);
  archFrame(b, w * 0.72, h - w * 0.14, 'round', w * 0.14, 0.12, x, y, z);
  if (b.detail) archFrame(b, w, h, 'round', w * 0.1, 0.22, x, y, z);
}

/** Polygonal drum with arched windows, corner colonettes, scalloped eaves and a dome. */
export interface ByzantineDrumOptions {
  /** Distance from the axis to the faces. */
  r: number;
  h: number;
  sides?: number;
  /** Height of the dome above the eaves. */
  rise?: number;
  roof?: 'lead' | 'tile';
  cross?: CrossStyle | 'none';
}

/** Drum and dome of a Byzantine church; the eaves arch up over every window. Stands on y = 0. */
export function byzantineDrum(b: ModelBuilderApi, o: ByzantineDrumOptions): void {
  const sides = o.sides ?? (o.r > 5 ? 16 : o.r > 3 ? 12 : 8), rise = o.rise ?? o.r * 0.62;
  const s = 2 * o.r * Math.tan(Math.PI / sides), scallop = s * 0.26;
  const roof: Surface = o.roof === 'tile' ? SURF.tile : SURF.lead;
  const n = b.lod === 0 ? 8 : b.lod === 1 ? 3 : 1;
  const top = (t: number) => o.h + scallop * Math.sin(Math.PI * t);
  const domeY = o.h + scallop * 0.55, domeR = o.r * 0.95;
  const sign = o.cross ?? 'latin';
  b.collideCylinder(o.r, o.h);
  b.ring(sides, 0, (c) => {
    const z = -o.r;
    use(c, SURF.brick);
    face(c, [[-s / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [s * (i / n - 0.5), top(i / n)] as const), [s / 2, 0]], 0, 0, z);
    if (c.lod === 2) return;
    archWindow(c, { w: s * 0.44, h: o.h * 0.72, band: s * 0.09, trim: SURF.brickDark, sill: false }, 0, o.h * 0.14, z);
    use(c, SURF.stone);
    c.box(s + 0.04, 0.2, 0.12, { z: z - 0.05 });
    if (c.detail) c.at({ x: -s / 2, z }, (k) => k.cylinder(s * 0.07, o.h, { segments: 6, caps: false }));
    // Lead or tile skirt that follows the arches and runs up into the dome.
    const out = z - 0.2, inner = -domeR * 0.93, k = domeR / o.r * 0.93, back = domeY + rise * 0.28;
    for (let i = 0; i < n; i++) {
      const [a, e] = [i / n, (i + 1) / n];
      const p: Vec3 = [s * (a - 0.5), top(a), out], q: Vec3 = [s * (e - 0.5), top(e), out];
      const up = (v: Vec3, d: number): Vec3 => [v[0], v[1] + d, v[2]];
      use(c, roof);
      c.quad(up(p, 0.18), [p[0] * k, back, inner], [q[0] * k, back, inner], up(q, 0.18));
      c.quad(p, up(p, 0.18), up(q, 0.18), q);
      use(c, SURF.brickDark).quad(p, q, [q[0], q[1], z], [p[0], p[1], z]);
    }
  }, { start: Math.PI / sides });
  use(b, roof).cylinder(o.r * 1.005, domeY - o.h + 0.06, { y: o.h - 0.02, top: domeR, segments: sides * 2, caps: false });
  b.at(0, domeY, 0, (c) => {
    leadDome(c, { r: domeR, rise, alem: 0, material: roof[0], segments: sides * 3, ribs: o.roof === 'tile' ? 0 : sides });
    if (sign !== 'none') c.at(0, rise - 0.05, 0, (k) => cross(k, Math.max(0.8, o.r * 0.34), { style: sign }));
  });
}

/** Polygonal apse projecting to -Z from a wall on z = 0, with windows, niches and a half dome. */
export function byzantineApse(b: ModelBuilderApi, o: { r: number; h: number; faces?: number; rows?: number; roof?: 'lead' | 'tile' }): void {
  const n = o.faces ?? (o.r > 2.5 ? 5 : 3), s = 2 * o.r * Math.tan(Math.PI / (2 * n)), rows = o.rows ?? (o.h > 7 ? 2 : 1);
  const bh = o.h / rows;
  b.collideCylinder(o.r * 0.95, o.h);
  for (let i = 0; i < n; i++) {
    b.at({ ry: -Math.PI / 2 + (Math.PI * (i + 0.5)) / n }, (c) => {
      const z = -o.r;
      // Only the face exists; brick and stone courses as strips.
      const course = c.lod ? 2.5 : 1.25;
      for (let y = 0; y < o.h - 0.01; y += c.lod === 2 ? o.h : course) {
        const step = c.lod === 2 ? o.h : course, low = Math.min(step * 0.72, o.h - y), high = Math.min(step * 0.28, o.h - y - low);
        use(c, SURF.brick);
        face(c, [[-s / 2, 0], [-s / 2, low], [s / 2, low], [s / 2, 0]], 0, y, z);
        if (high > 0.01) use(c, c.lod === 2 ? SURF.brick : SURF.stone), face(c, [[-s / 2, 0], [-s / 2, high], [s / 2, high], [s / 2, 0]], 0, y + low, z);
      }
      for (let row = 0; row < rows; row++) {
        const y = row * bh + bh * 0.2, w = s * 0.52, h = bh * 0.66;
        if (i === (n - 1) / 2 || row === rows - 1) archWindow(c, { w: w * 0.85, h, trim: SURF.brickDark, band: w * 0.14 }, 0, y, z);
        else blindNiche(c, w, h, 0, y, z);
      }
      if (c.lod < 2) use(c, SURF.stone).box(s + 0.15, 0.25, 0.25, { y: o.h - 0.1, z: z - 0.05 });
    });
  }
  const roof = o.roof === 'tile' ? SURF.tile : SURF.lead;
  b.at(0, o.h + 0.12, 0, (c) => leadDome(c, { r: o.r * 1.06, rise: o.r * 0.6, half: true, alem: 0, ribs: 0, material: roof[0] }));
}

/** A cross-in-square church with its annexes. */
export interface ByzantineChurchOptions {
  /** Across the church. */
  width: number;
  /** Naos from the narthex wall to the apse wall. */
  depth: number;
  /** Eaves of the naos block. */
  h?: number;
  /** Radius and drum height of the central dome. */
  domeR?: number;
  drumH?: number;
  drumSides?: number;
  /** Raised arms of the cross with barrel roofs. */
  arms?: boolean;
  /** Depth of the narthex; 0 = none. */
  narthex?: number;
  narthexDomes?: 0 | 2 | 3;
  /** Depth of an open exonarthex in front. */
  exonarthex?: number;
  apses?: 1 | 3;
  /** Funeral chapel along one flank: -1 at -X (south when the door looks west), 1 at +X. */
  chapel?: -1 | 0 | 1;
  chapelDomes?: 1 | 3;
  /** Ottoman minaret at a front corner. */
  minaret?: -1 | 0 | 1;
  minaretStyle?: MinaretStyle;
  /** Heavy flying buttress against the main apse side. */
  buttress?: boolean;
  roof?: 'lead' | 'tile';
  cross?: CrossStyle | 'none';
}

/** Byzantine church: banded walls, cross arms, drum domes, apses, narthex, side chapel. Door faces -Z, centred on the naos. */
export function byzantineChurch(b: ModelBuilderApi, o: ByzantineChurchOptions): void {
  const { width: W, depth: D } = o, h = o.h ?? 8, roof = o.roof ?? 'lead', roofS: Surface = roof === 'tile' ? SURF.tile : SURF.lead;
  const domeR = o.domeR ?? W * 0.24, drumH = o.drumH ?? domeR * 0.95, arms = o.arms !== false;
  const nd = o.narthex ?? 4, exo = o.exonarthex ?? 0, sign = o.cross ?? 'latin';
  const arm = Math.min(domeR * 2 + 1, W * 0.62, D * 0.62), rise = arm * 0.3, armH = arms ? 2.2 : 0;

  bandedBlock(b, W, h, D);
  cornice(b, W, D, h);
  // Flanks: windows above blind niches.
  faces(b, W, D, (c, len) => {
    const n = Math.max(2, Math.round(len / 3.4));
    for (const x of bays(len, n)) {
      blindNiche(c, (len / n) * 0.6, h * 0.42, x, 0.3);
      archWindow(c, { w: 0.95, h: h * 0.26, trim: SURF.brickDark, band: 0.22, bars: [2, 3] }, x, h * 0.58);
    }
  }, [1, 3]);
  if (arms) {
    for (const [ry, len, span] of [[0, D, arm], [Math.PI / 2, W, arm]] as const) {
      b.at({ y: h, ry }, (c) => {
        bandedBlock(c, span, armH, len + 0.04, { solid: false });
        c.at(0, armH, 0, (k) => barrelRoof(k, span, len + 0.04, rise, roofS, SURF.brick));
        for (const end of [0, Math.PI]) c.at({ ry: end }, (k) => {
          for (const x of [-span * 0.24, 0, span * 0.24]) archWindow(k, { w: span * 0.14, h: armH * 0.8 + (x ? 0 : rise * 0.55), trim: SURF.brickDark, sill: false }, x, armH * 0.1, -len / 2 - 0.02);
        });
      });
    }
    // Corner bays: low hipped roofs.
    const cw = (W - arm) / 2, cd = (D - arm) / 2;
    use(b, roofS);
    if (cw > 0.8 && cd > 0.8) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      use(b, roofS).roof('pyramid', cw, cd, Math.min(cw, cd) * 0.22, { x: (sx * (W - cw)) / 2, y: h + 0.15, z: (sz * (D - cd)) / 2, overhang: 0.15 });
    }
  } else {
    use(b, roofS).roof('hip', W, D, Math.min(W, D) * 0.1, { y: h + 0.15, overhang: 0.2 });
  }
  const base = h + (arms ? armH + rise - 0.6 : Math.min(W, D) * 0.06);
  b.at(0, base, 0, (c) => {
    bandedBlock(c, domeR * 2.05, 0.7, domeR * 2.05, { solid: false });
    c.at(0, 0.7, 0, (k) => byzantineDrum(k, { r: domeR, h: drumH, sides: o.drumSides, roof, cross: sign }));
  });

  // Apses at the back.
  const main = Math.min(W * 0.2, 3.6);
  b.at({ z: D / 2, ry: Math.PI }, (c) => {
    byzantineApse(c, { r: main, h: h * 0.95, roof });
    if ((o.apses ?? 3) === 3) for (const sx of [-1, 1]) c.at(sx * (main + (W / 2 - main) / 2), 0, 0, (k) => byzantineApse(k, { r: Math.min(main * 0.6, (W / 2 - main) / 2), h: h * 0.7, faces: 3, roof }));
  });
  if (o.buttress) flyingButtress(b, (-(o.chapel || -1)) * (W * 0.32), D / 2, h);

  let front = -D / 2;
  if (nd > 0) {
    const nw = W + (o.chapel ? 0.02 : 0.6), nh = h * 0.72, z = front - nd / 2;
    narthexBlock(b, nw, nh, nd, z, roofS, exo > 0);
    const count = o.narthexDomes ?? 2;
    const xs = count === 3 ? [-nw * 0.34, 0, nw * 0.34] : count === 2 ? [-nw * 0.31, nw * 0.31] : [];
    for (const x of xs) b.at(x, nh + 0.1, z, (c) => {
      const r = Math.min(nd * 0.42, 2.1);
      byzantineDrum(c, { r, h: r * 0.75, sides: 8, roof, cross: sign });
    });
    front -= nd;
  }
  if (exo > 0) {
    const ew = W + (o.chapel ? 0.02 : 1.2), eh = h * 0.55;
    exonarthex(b, ew, eh, exo, front, roofS);
    front -= exo;
  }
  if (o.chapel) chapelWing(b, o, o.chapel, -D / 2 - nd, D / 2, h * 0.82, roof, sign);
  if (o.minaret) {
    const x = o.minaret * (W / 2 + (o.chapel === o.minaret ? Math.max(4.5, W * 0.34) : 0) + 0.6);
    b.at(x, 0, front + 1.2, (c) => minaret(c, { height: h * 3, style: o.minaretStyle ?? 'brick', balconies: 1, base: h * 0.8, doorYaw: 0 }));
  }
  b.anchor('door.main', [0, 0, front - 1.2]);
}

function cornice(b: ModelBuilderApi, w: number, d: number, y: number, x = 0, z = 0): void {
  if (b.lod === 2) return;
  use(b, SURF.stone).box(w + 0.35, 0.16, d + 0.35, { x, y: y - 0.05, z });
  if (b.detail) use(b, SURF.brickDark).box(w + 0.2, 0.14, d + 0.2, { x, y: y - 0.19, z, skip: 't' });
}

function narthexBlock(b: ModelBuilderApi, w: number, h: number, d: number, z: number, roof: Surface, hidden: boolean): void {
  bandedBlock(b, w, h, d, { z });
  cornice(b, w, d, h, 0, z);
  use(b, roof).roof('hip', w, d, d * 0.14, { y: h + 0.1, z, overhang: 0.12 });
  b.at({ z: z - d / 2 }, (c) => {
    archDoor(c, 2, Math.min(3.6, h * 0.7), { trim: SURF.marble });
    if (hidden) return;
    for (const x of bays(w, 5)) if (Math.abs(x) > 2) {
      blindNiche(c, (w / 5) * 0.65, h * 0.5, x, 0.2);
      archWindow(c, { w: 0.9, h: h * 0.24, trim: SURF.brickDark, bars: [2, 2] }, x, h * 0.62);
    }
  });
  for (const sx of [-1, 1]) b.at({ x: (sx * w) / 2, z, ry: (-sx * Math.PI) / 2 }, (c) => blindNiche(c, d * 0.6, h * 0.7, 0, 0.2));
}

/** Open front of brick arches on stone piers under a lean-to roof; its back is at z. */
function exonarthex(b: ModelBuilderApi, w: number, h: number, d: number, z: number, roof: Surface): void {
  const n = Math.max(3, Math.round(w / 3.6) | 1), bay = w / n, open = bay - 0.7, spring = h - open / 2 - 0.6;
  b.at({ z: z - d }, (c) => {
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + i * bay;
      use(c, SURF.stone).box(0.7, spring, 0.7, { x, z: 0.35, skip: 'b' }).collideBox(0.7, spring, 0.7, { x, z: 0.35 });
    }
    for (const x of bays(w, n)) {
      use(c, SURF.brick);
      // Spandrels between the arches.
      const m = c.lod === 0 ? 8 : 4, arc = Array.from({ length: m + 1 }, (_, i) => [-(open / 2) * Math.cos((Math.PI * i) / m), spring + (open / 2) * Math.sin((Math.PI * i) / m)] as const);
      face(c, [[-bay / 2, spring], [-bay / 2, h], [bay / 2, h], [bay / 2, spring], ...arc.slice().reverse()], x, 0, 0);
      archFrame(c, open, spring + open / 2, 'round', 0.3, 0.12, x, 0, 0);
    }
    use(c, SURF.stone).box(w + 0.7, 0.2, 0.9, { y: h, z: 0.35 });
    use(c, roof).roof('shed', w, d, 0.9, { y: h + 0.2, z: d / 2, overhang: 0.2 });
  });
  for (const sx of [-1, 1]) b.at({ x: (sx * w) / 2, z: z - d / 2, ry: (-sx * Math.PI) / 2 }, (c) => {
    bandedBlock(c, d, h, 0.5, { z: 0.25 });
    archWindow(c, { w: 1, h: h * 0.45, trim: SURF.brickDark }, 0, h * 0.3);
  });
}

function chapelWing(b: ModelBuilderApi, o: ByzantineChurchOptions, side: 1 | -1, z0: number, z1: number, h: number, roof: 'lead' | 'tile', sign: CrossStyle | 'none'): void {
  const w = Math.max(4.5, o.width * 0.34), d = z1 - z0, x = side * (o.width / 2 + w / 2), z = (z0 + z1) / 2;
  const roofS: Surface = roof === 'tile' ? SURF.tile : SURF.lead;
  bandedBlock(b, w, h, d, { x, z });
  cornice(b, w, d, h, x, z);
  use(b, roofS).roof('hip', w, d, w * 0.14, { x, y: h + 0.1, z, overhang: 0.1 });
  b.at({ x: x + (side * w) / 2, z, ry: (-side * Math.PI) / 2 }, (c) => {
    const n = Math.max(3, Math.round(d / 3.6));
    for (const bx of bays(d, n)) {
      blindNiche(c, (d / n) * 0.66, h * 0.46, bx, 0.25);
      archWindow(c, { w: 0.9, h: h * 0.24, trim: SURF.brickDark, bars: [2, 2] }, bx, h * 0.62);
    }
  });
  const r = Math.min(w * 0.42, 3);
  b.at(x, h + w * 0.06, z + d * 0.08, (c) => byzantineDrum(c, { r, h: r, sides: 10, roof, cross: sign }));
  if (o.chapelDomes === 3) for (const k of [0.15, 0.33]) b.at(x, h + 0.2, z0 + d * k - 0.6, (c) => byzantineDrum(c, { r: r * 0.6, h: r * 0.55, sides: 8, roof, cross: sign }));
  b.at({ x, z: z1, ry: Math.PI }, (c) => byzantineApse(c, { r: w * 0.36, h: h * 0.9, faces: 5, roof }));
  b.at({ x, z: z0 }, (c) => archDoor(c, 1.4, 2.8, { trim: SURF.marble }));
}

/** Pier with a raking half arch that props the wall behind it. */
function flyingButtress(b: ModelBuilderApi, x: number, z: number, h: number): void {
  const reach = 5, t = 1.1;
  bandedBlock(b, t, h * 0.55, 1.4, { x, z: z + reach });
  use(b, SURF.brick);
  const n = b.lod === 0 ? 8 : 3;
  b.at({ x, z, ry: -Math.PI / 2 }, (c) => {
    // In this frame +X points away from the wall (towards +Z of the church).
    const under = (i: number) => [reach * Math.sin((Math.PI / 2) * (i / n)), h * 0.72 * Math.cos((Math.PI / 2) * (i / n))] as const;
    const over = (u: number) => h * 0.9 - (h * 0.9 - h * 0.6) * (u / (reach + 0.7));
    const pts: Vec3[] = [];
    for (let i = 0; i <= n; i++) pts.push([under(i)[0], under(i)[1], 0]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const [p, q] = [under(i), under(i + 1)];
        const quad: Vec3[] = [[p[0], p[1], (s * t) / 2], [q[0], q[1], (s * t) / 2], [q[0], over(q[0]), (s * t) / 2], [p[0], over(p[0]), (s * t) / 2]];
        c.polygon(s < 0 ? quad.reverse() : quad);
      }
    }
    for (let i = 0; i < n; i++) {
      const [p, q] = [under(i), under(i + 1)];
      c.quad([p[0], p[1], -t / 2], [q[0], q[1], -t / 2], [q[0], q[1], t / 2], [p[0], p[1], t / 2]);
    }
    use(c, SURF.lead).quad([0, over(0) + 0.05, -t / 2 - 0.1], [0, over(0) + 0.05, t / 2 + 0.1], [reach + 0.7, over(reach + 0.7) + 0.05, t / 2 + 0.1], [reach + 0.7, over(reach + 0.7) + 0.05, -t / 2 - 0.1]);
  });
}

/** Well-known churches as options for `byzantineChurch`. */
export const BYZANTINE_CHURCHES = {
  chora: { width: 15, depth: 13, h: 8.5, domeR: 3.9, drumH: 3.6, drumSides: 16, narthex: 4.2, narthexDomes: 2, exonarthex: 4, chapel: -1, minaret: -1, buttress: true },
  pammakaristos: { width: 14, depth: 15, h: 9, domeR: 2.6, drumH: 3, narthex: 4, narthexDomes: 3, chapel: -1, chapelDomes: 3 },
  zeyrek: { width: 17, depth: 18, h: 10.5, domeR: 4.2, drumH: 4, drumSides: 16, narthex: 6, narthexDomes: 2, exonarthex: 4, minaret: 1 },
  littleHagiaSophia: { width: 30, depth: 28, h: 12, domeR: 8.4, drumH: 3.6, drumSides: 16, arms: false, narthex: 5, narthexDomes: 0, exonarthex: 5, apses: 1, minaret: 1, minaretStyle: 'classical', cross: 'none' },
} as const satisfies Record<string, ByzantineChurchOptions>;
