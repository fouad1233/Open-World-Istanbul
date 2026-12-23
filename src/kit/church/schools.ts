import type { ModelBuilderApi } from '@contracts';
import { ironGate, starOfDavid } from './details.ts';
import { archFrame, bays, face, faces, headCurve, openingPoints, pediment, type Surface, SURF, use } from './shapes.ts';
import { towerCap } from './towers.ts';
import { archDoor, type ArchWindow, archWindow, windowSet } from './windows.ts';

interface Wing {
  w: number;
  h: number;
  d: number;
  x?: number;
  y?: number;
  z?: number;
  floors: number;
  wall: Surface;
  trim: Surface;
  head?: 'round' | 'pointed' | 'segmental' | 'flat';
  /** Height of the hipped roof; 0 = flat. */
  roof?: number;
  roofSurface?: Surface;
  /** Faces that get windows: 0 front, 1 right, 2 back, 3 left. */
  sides?: readonly number[];
}

/** A block with rows of windows, string courses and a roof: the piece every institution is built of. */
function wing(b: ModelBuilderApi, o: Wing): void {
  const { x = 0, y = 0, z = 0, w, h, d } = o, floor = h / o.floors;
  b.at(x, y, z, (c) => {
    use(c, o.wall).box(w, h, d, { skip: 'b' }).collideBox(w, h, d);
    if (o.roof) use(c, o.roofSurface ?? SURF.tile).roof('hip', w, d, o.roof, { y: h + 0.15, overhang: 0.5 });
    if (c.lod === 2) return;
    use(c, o.trim).box(w + 0.7, 0.3, d + 0.7, { y: h - 0.1 });
    for (let f = 1; f < o.floors; f++) c.box(w + 0.16, 0.18, d + 0.16, { y: f * floor - 0.05 });
    faces(c, w, d, (s, len) => {
      const n = Math.max(1, Math.round(len / 3));
      for (let f = 0; f < o.floors; f++) {
        const spec: ArchWindow = { w: 1.25, h: floor * 0.64, head: f === o.floors - 1 ? (o.head ?? 'round') : 'segmental', trim: o.trim, bars: [2, 3] };
        windowSet(s, spec, bays(len, n).map((v) => ({ x: v, y: f * floor + floor * 0.2 })));
      }
    }, o.sides ?? [0, 1, 2, 3]);
  });
}

/** The red-brick Greek Orthodox College of Fener: castle-like wings, turrets and a domed central tower. Front faces -Z. */
export function redBrickSchool(b: ModelBuilderApi, o: { width?: number; depth?: number } = {}): void {
  const W = o.width ?? 56, D = o.depth ?? 18, brick = SURF.redBrick, trim: Surface = ['limestone', '#c9b79a'];
  wing(b, { w: W, h: 15, d: D, floors: 3, wall: brick, trim, roof: 3, roofSurface: SURF.lead });
  // End pavilions and the central block step forward and rise higher.
  for (const s of [-1, 1]) {
    const x = (s * (W - 9)) / 2;
    wing(b, { x, w: 9.4, h: 19, d: D + 3, floors: 4, wall: brick, trim, roof: 2.6, roofSurface: SURF.lead });
    b.at(x, 19, -D / 2 - 1.5, (c) => battlements(c, 9.4, brick));
  }
  wing(b, { z: -1.5, w: 17, h: 21, d: D + 2, floors: 4, wall: brick, trim, head: 'pointed' });
  b.at(0, 21, -D / 2 - 2.5, (c) => battlements(c, 17, brick));
  for (const x of [-8.5, 8.5, -W / 2, W / 2]) b.at(x, 0, -D / 2 - (Math.abs(x) < 10 ? 2.5 : 1.5), (c) => turret(c, Math.abs(x) < 10 ? 24 : 21.5, brick, trim));
  // The observatory tower with its dome.
  b.at(0, 21, 0, (c) => {
    use(c, brick).box(10, 5, 10, { skip: 'b' });
    faces(c, 10, 10, (s) => windowSet(s, { w: 1.4, h: 3, trim }, bays(9, 3).map((v) => ({ x: v, y: 1 }))));
    use(c, trim).box(10.6, 0.4, 10.6, { y: 4.9 });
    use(c, brick).cylinder(4.4, 6, { y: 5.3, segments: 8, flat: true, caps: false });
    c.ring(8, 0, (k) => archWindow(k, { w: 1.3, h: 3.4, trim }, 0, 6.3, -4.4 * Math.cos(Math.PI / 8)), { start: Math.PI / 8 });
    use(c, trim).cylinder(4.75, 0.4, { y: 11.2, segments: 8, flat: true });
    use(c, SURF.lead).dome(4.5, { y: 11.6, rise: 4.6, segments: c.lod ? 8 : 32, ribs: c.lod ? 0 : 8 });
    c.at(0, 16, 0, (k) => towerCap(k, 'lantern', 1.7, 2, SURF.lead, trim));
  });
  b.at({ z: -D / 2 - 2.5 }, (c) => {
    archDoor(c, 3, 5.6, { trim: SURF.marble }, 0, 0, -0.05);
    if (c.lod < 2) use(c, trim).box(6, 0.5, 1.2, { y: 6, z: -0.5 }), use(c, brick), pediment(c, 8, 2.6, 0, 21, -0.1);
  });
  b.anchor('door.main', [0, 0, -D / 2 - 4]);
}

function battlements(b: ModelBuilderApi, w: number, wall: Surface): void {
  if (b.lod === 2 || w < 1) return;
  use(b, wall).box(w, 0.6, 0.45, { z: 0.22 });
  for (const x of bays(w, Math.max(1, Math.round(w / 1.3)))) b.box(0.7, 0.7, 0.45, { x, y: 0.6, z: 0.22, skip: 'b' });
}

function turret(b: ModelBuilderApi, h: number, brick: Surface, trim: Surface): void {
  use(b, brick).cylinder(1.3, h, { segments: 8, flat: true, caps: false });
  b.collideCylinder(1.3, h);
  if (b.lod < 2) for (const y of [5, 10, 15, h - 0.4]) use(b, trim).cylinder(1.5, 0.35, { y, segments: 8, flat: true });
  use(b, SURF.lead).cone(1.5, 3.4, { y: h, segments: 8, flat: true, caps: false });
}

/** Grey-buff stone college hall with a pedimented centre (Robert College, Boğaziçi). Front faces -Z. */
export function stoneCollege(b: ModelBuilderApi, o: { width?: number; depth?: number; floors?: number } = {}): void {
  const W = o.width ?? 38, D = o.depth ?? 16, floors = o.floors ?? 3, h = floors * 4.2;
  const wall: Surface = ['ashlar-rough', '#b9ad93'], trim = SURF.pale;
  wing(b, { w: W, h, d: D, floors, wall, trim, head: 'round', roof: 2.8 });
  wing(b, { z: -1.2, w: W * 0.34, h: h + 1.2, d: D + 1, floors, wall, trim });
  b.at({ z: -D / 2 - 1.7 }, (c) => {
    use(c, wall), pediment(c, W * 0.36, 3, 0, h + 1.2, -0.05);
    if (c.lod === 2) return;
    use(c, trim).box(W * 0.37, 0.4, 0.8, { y: h + 1.1, z: -0.1 });
    archDoor(c, 2.6, 4.4, { trim: SURF.marble }, 0, 0, -0.05);
    for (const x of [-2.6, -1.8, 1.8, 2.6]) use(c, SURF.marble).cylinder(0.24, 4.4, { x, z: -0.6, segments: 10 });
    use(c, SURF.marble).box(6.4, 0.6, 1.4, { y: 4.4, z: -0.4 });
  });
  b.anchor('door.main', [0, 0, -D / 2 - 3.5]);
}

/** Huge cream school of Haydarpaşa: long ranges between two clock towers, corner pavilions, round-arched rows. */
export function towerSchool(b: ModelBuilderApi, o: { width?: number; depth?: number; towerH?: number } = {}): void {
  const W = o.width ?? 80, D = o.depth ?? 22, T = o.towerH ?? 42;
  const wall: Surface = ['plaster', '#d9bf8c'], trim = SURF.pale;
  wing(b, { w: W, h: 18, d: D, floors: 4, wall, trim, roof: 3.6 });
  for (const s of [-1, 1]) wing(b, { x: (s * (W - 12)) / 2, w: 12.4, h: 21, d: D + 4, floors: 4, wall, trim, roof: 3.4 });
  for (const s of [-1, 1]) b.at(s * W * 0.14, 0, -D / 2 - 1, (c) => {
    wing(c, { w: 8, h: T * 0.66, d: 8, floors: 6, wall, trim });
    c.at(0, T * 0.66, 0, (k) => {
      use(k, wall).box(6, T * 0.16, 6, { skip: 'b' });
      faces(k, 6, 6, (f) => {
        f.mat('white');
        const n = f.lod ? 8 : 16;
        face(f, Array.from({ length: n }, (_, i) => [-1.5 * Math.cos((i / n) * Math.PI * 2), 1.5 * Math.sin((i / n) * Math.PI * 2)] as const), 0, T * 0.08, -0.06);
        if (f.lod === 0) use(f, SURF.iron).box(0.12, 1.1, 0.04, { y: T * 0.08, z: -0.1 }).box(0.8, 0.12, 0.04, { x: 0.4, y: T * 0.08, z: -0.1 });
      });
      use(k, trim).box(6.8, 0.4, 6.8, { y: T * 0.16 });
      use(k, SURF.lead).roof('pyramid', 6, 6, T * 0.16, { y: T * 0.16 + 0.4, overhang: 0.3 });
    });
  });
  b.at({ z: -D / 2 }, (c) => {
    archDoor(c, 4, 7, { trim: SURF.marble }, 0, 0, -0.05);
    use(c, wall), pediment(c, 14, 3, 0, 18, -0.1);
  });
  b.anchor('door.main', [0, 0, -D / 2 - 6]);
}

/** Monumental school gate of iron and marble between gilded piers (Galatasaray). Front on z = 0. */
export function monumentalGate(b: ModelBuilderApi, o: { width?: number; h?: number; open?: boolean } = {}): void {
  const W = o.width ?? 14, h = o.h ?? 7.5, gw = W * 0.34, side = W * 0.17;
  const piers = [-W / 2 + 0.6, -gw / 2 - 0.6, gw / 2 + 0.6, W / 2 - 0.6];
  for (const [i, x] of piers.entries()) {
    const big = i === 1 || i === 2, ph = big ? h : h * 0.72;
    use(b, SURF.marble).box(1.2, ph, 1.2, { x, skip: 'b' }).collideBox(1.2, ph, 1.2, { x });
    if (b.lod === 2) continue;
    b.box(1.5, 0.8, 1.5, { x, bevel: 0.08 }).box(1.55, 0.35, 1.55, { x, y: ph, bevel: 0.05 });
    b.box(0.9, 0.5, 0.9, { x, y: ph + 0.35 });
    use(b, SURF.gold).sphere(big ? 0.45 : 0.3, { x, y: ph + 0.85, segments: 10 });
    if (b.detail) {
      for (const dx of [-0.35, 0, 0.35]) use(b, ['marble-grey']).box(0.14, ph - 2.2, 0.1, { x: x + dx, y: 1.3, z: -0.63 });
      b.mat('lamp').sphere(0.2, { x, y: ph + 1.45, segments: 8 });
    }
  }
  b.at({ z: 0 }, (c) => ironGate(c, gw, h * 0.7, { open: o.open ?? false, gilded: true }));
  for (const s of [-1, 1]) b.at({ x: s * (gw / 2 + 1.2 + side / 2) }, (c) => ironGate(c, side, h * 0.52, { gilded: true }));
  if (b.lod < 2) {
    // Gilded crest over the main gate.
    use(b, SURF.gold);
    const n = b.lod ? 6 : 14;
    const arc = headCurve(gw, 'segmental', n);
    for (let i = 0; i < n; i++) b.cable([arc[i]![0], h * 0.78 + arc[i]![1], 0], [arc[i + 1]![0], h * 0.78 + arc[i + 1]![1], 0], 0, 0.09, 1);
    b.mat('metal-painted', '#7a1f22').box(gw * 0.34, 0.9, 0.12, { y: h * 0.82 });
    use(b, SURF.gold).sphere(0.3, { y: h * 0.82 + 0.85, segments: 8 });
  }
  b.light([0, h * 0.8, -1.5], { color: '#ffdca0', intensity: 60, range: 14, when: 'night' });
}

/** The great timber orphanage on Büyükada: hundreds of windows, gables, weathered boards. `decay` 0..1 breaks it. */
export function timberInstitution(b: ModelBuilderApi, o: { width?: number; depth?: number; floors?: number; decay?: number; wall?: Surface } = {}): void {
  const W = o.width ?? 78, D = o.depth ?? 15, floors = o.floors ?? 5, fh = 3.3, decay = o.decay ?? 0.4;
  const wall: Surface = o.wall ?? ['wood-weathered', '#8a7a68'], trim: Surface = ['wood-painted', '#b7ab97'];
  const block = (x: number, z: number, w: number, d: number, levels: number, gable: boolean) => {
    const h = levels * fh;
    b.at(x, 0, z, (c) => {
      use(c, SURF.stone).box(w + 0.3, 1.2, d + 0.3, { skip: 'b' });
      use(c, wall).box(w, h, d, { y: 1.2, skip: 'b' }).collideBox(w, h + 1.2, d);
      use(c, ['roof-tile-old', '#83503c']).roof(gable ? 'gable' : 'hip', w, d, Math.min(w, d) * 0.2, { y: h + 1.3, overhang: 0.6 });
      if (gable) for (const ry of [0, Math.PI]) c.at({ ry }, (k) => { use(k, wall); pediment(k, w, Math.min(w, d) * 0.2, 0, h + 1.2, -d / 2 - 0.02); });
      if (c.lod === 2) return;
      faces(c, w, d, (s, len) => {
        const n = Math.max(2, Math.round(len / 2.2)), whole: Array<{ x: number; y: number }> = [], broken: Array<{ x: number; y: number }> = [];
        for (let f = 0; f < levels; f++) {
          use(s, trim).box(len + 0.2, 0.16, 0.14, { y: 1.2 + f * fh, z: -0.05, skip: 'k' });
          for (const v of bays(len, n)) (s.random() < decay * 0.35 ? broken : whole).push({ x: v, y: 1.2 + f * fh + 0.75 });
        }
        windowSet(s, { w: 1, h: 1.85, head: 'flat', trim, bars: [2, 3], band: 0.14 }, whole);
        windowSet(s, { w: 1, h: 1.85, head: 'flat', trim: wall, glass: 'black', band: 0.1 }, broken);
        if (s.detail) for (let i = 0; i <= n; i += 2) use(s, trim).box(0.2, h, 0.12, { x: -len / 2 + (len * i) / n, y: 1.2, z: -0.05, skip: 'bk' });
      });
    });
  };
  block(0, 0, W, D, floors, false);
  block(0, -3, 17, D + 2, floors + 1, true);
  for (const s of [-1, 1]) block((s * (W - 10)) / 2, -2.5, 10, D + 3, floors, true);
  b.at({ z: -D / 2 - 4 }, (c) => {
    if (c.lod === 2) return;
    use(c, trim);
    for (const x of [-4, -1.4, 1.4, 4]) c.box(0.3, 3.4, 0.3, { x, z: -1.6 });
    c.box(9, 0.3, 2.6, { y: 3.4, z: -0.9 });
    archDoor(c, 2, 3.3, { head: 'segmental', trim, tympanum: false }, 0, 0, -0.05);
  });
  b.anchor('door.main', [0, 0, -D / 2 - 7]);
}

/** Hall of a community school or hospital: two or three rendered storeys behind a gate, with its emblem in the gable. */
export function communitySchool(b: ModelBuilderApi, o: { width?: number; depth?: number; floors?: number; wall?: Surface; emblem?: 'cross' | 'star' | 'none' } = {}): void {
  const W = o.width ?? 22, D = o.depth ?? 12, floors = o.floors ?? 3, h = floors * 3.8;
  const wall = o.wall ?? (['plaster', '#c9967a'] as Surface);
  wing(b, { w: W, h, d: D, floors, wall, trim: SURF.pale, roof: 2.4 });
  b.at({ z: -D / 2 - 0.1 }, (c) => {
    use(c, wall), face(c, openingPoints(6, h, 'flat', 1), 0, 0, -0.12);
    pediment(c, 6.4, 2, 0, h, -0.12);
    archDoor(c, 2.2, 3.6, { trim: SURF.marble }, 0, 0, -0.14);
    for (let f = 1; f < floors; f++) windowSet(c, { w: 1.2, h: 2.4, trim: SURF.pale, bars: [2, 3] }, [-1.7, 0, 1.7].map((x) => ({ x, y: f * 3.8 + 0.7, z: -0.14 })));
    if (o.emblem === 'star') starOfDavid(c, 0.55, 0, h + 0.75, -0.14);
    else if (o.emblem !== 'none') use(c, SURF.pale).box(0.22, 1.1, 0.1, { y: h + 0.25, z: -0.16 }).box(0.8, 0.22, 0.1, { y: h + 0.85, z: -0.16 });
    if (c.detail) use(c, SURF.pale), archFrame(c, 2.6, 3.9, 'round', 0.2, 0.3, 0, 0, -0.14);
  });
  b.anchor('door.main', [0, 0, -D / 2 - 1.5]);
}
