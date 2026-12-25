import type { ModelBuilderApi, Vec2 } from '@contracts';
import { edges, growPlan, rectPlan } from '../houses/shapes.ts';
import { arcade, lantern } from '../ottoman/arcades.ts';
import { alem, leadDome, littleDome } from '../ottoman/domes.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { inscription, woodenDoor } from '../ottoman/portal.ts';
import { polygonOutline } from '../ottoman/shapes.ts';
import { iznikPanel } from '../ottoman/tiles.ts';
import { classicColumn } from './columns.ts';
import { crestRow, paintedEaves } from './crests.ts';
import { entablature, stoneBalustrade } from './entablature.ts';
import { palaceFront, type PalaceStorey } from './front.ts';
import { grandStairs, stairsDepth } from './stairs.ts';
import { lay, type Masonry } from './stone.ts';

/** Rubble and pale stone of the old palace. */
export const TOPKAPI: Masonry = { wall: { mat: 'limestone', tint: '#d3c7ad' }, trim: { mat: 'marble', tint: '#e9e4d8' }, shaft: { mat: 'marble', tint: '#ded8ca' }, joinery: '#5a3d28' };

/** Kiosk in a palace garden. */
export interface TileKioskOptions {
  /** `octagon` as the Baghdad and Revan Kiosks, or a rectangle `w` x `d`. */
  plan?: 'octagon' | 'rect';
  w?: number;
  d?: number;
  /** Height of the terrace it stands on. */
  terrace?: number;
  dome?: boolean;
  /** Tiles above the windows and between them. */
  tiles?: boolean;
  /** Arcade around the room. */
  gallery?: boolean;
  eaves?: number;
}

/** Domed kiosk of Topkapı with a marble arcade around it, blue tiles and wide painted eaves (Baghdad, Revan). Centred, door and stairs towards -Z. */
export function tileKiosk(b: ModelBuilderApi, o: TileKioskOptions = {}, shared?: Parts): void {
  const octagon = o.plan !== 'rect', w = o.w ?? 15, d = octagon ? w : o.d ?? w * 0.75, terrace = o.terrace ?? 1.2, gallery = o.gallery ?? true, tiles = o.tiles ?? true, h = 5.7, deep = 2.5;
  const outer: Vec2[] = octagon ? polygonOutline(8, w / 2) : rectPlan(w, d), room = gallery ? growPlan(outer, -deep) : outer, base = growPlan(outer, 0.9);
  withParts(b, shared, (parts) => {
    if (terrace > 0) {
      lay(b, TOPKAPI.trim).solid(() => b.extrude(base, terrace, { caps: 'top' }));
      b.at(0, 0, -(octagon ? w : d) / 2 - 0.9, () => grandStairs(b, { w: 3.2, h: terrace, cheeks: false, stone: TOPKAPI.trim }));
    }
    parts.at(b, { x: 0, y: terrace, z: 0 }, () => {
      const front = edges(room);
      front.forEach((e, i) => parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => {
        const n = Math.max(1, Math.round(e.length / 2.6)), door = i === 0;
        b.collideBox(door ? 0.4 : e.length, h, 0.6, { x: door ? e.length / 2 - 0.2 : 0, z: 0.3 });
        if (door) for (const x of [1, -1]) b.collideBox((e.length - 1.7) / 2, h, 0.6, { x: (x * (e.length + 1.7)) / 4, z: 0.3 });
        palaceFront(b, { w: e.length, bays: door && n > 1 ? n | 1 : n, stone: TOPKAPI, window: (_, k, q) => (door && k === ((n > 1 ? n | 1 : n) - 1) / 2 ? null : q), storeys: [{ h, sill: 0.5, course: 0.35, window: { kind: 'plain', w: 1.15, h: 2.1 } }] }, parts);
        if (door) woodenDoor(b, 1.7, 2.9, -0.04);
        if (!tiles || b.lod === 2) return;
        iznikPanel(b, e.length - 0.25, 1.65, { y: 3.55, z: -0.02 });
        const bay = e.length / n;
        if (b.detail && !door) for (let k = 0; k <= n; k++) { const x = Math.max(-e.length / 2 + 0.42, Math.min(e.length / 2 - 0.42, e.length / 2 - k * bay)); if (bay > 2.1) iznikPanel(b, 0.62, 2.5, { x, y: 0.55, z: -0.02 }); }
      }));
      if (gallery) {
        edges(outer).forEach((e, i) => parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => {
          const n = Math.max(1, Math.round(e.length / 2.9)) | 1;
          arcade(b, { bays: n, bay: e.length / n, columnH: 3.6, top: h, depth: 0.45, ends: i % 2 === 0, stone: 'marble', colors: ['#efe9dc', '#7f8f86'] }, parts);
          if (b.detail && i % 2 === 0) lantern(b, 0, 3.6, deep / 2, h);
        }));
        // Corner posts close the joint between two arcade walls.
        if (b.lod < 2) for (const [x, z] of outer) b.mat('marble').cylinder(0.26, h - 3.65, { x, y: 3.65, z, segments: 8, caps: false });
        // Painted ceiling of the gallery.
        outer.forEach((a, i) => { const j = (i + 1) % outer.length, c = outer[j]!, [p, q] = [room[i]!, room[j]!]; b.mat('wood-painted', '#b98f4d').quad([p[0], h - 0.02, p[1]], [q[0], h - 0.02, q[1]], [c[0], h - 0.02, c[1]], [a[0], h - 0.02, a[1]]); });
        if (terrace > 0) parts.at(b, { x: 0, z: 0 }, () => edges(growPlan(outer, 0.7)).forEach((e, i) => { if (i > 0) parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => stoneBalustrade(b, { length: e.length, h: 0.75, solid: true, bay: 3, collide: true, stone: TOPKAPI.trim }, parts)); }));
      }
      b.at(0, h, 0, () => {
        const out = o.eaves ?? 2.2, r = Math.min(...room.map(([x, z]) => Math.hypot(x, z))) * (octagon ? 0.86 : 0.62);
        paintedEaves(b, { plan: outer, out, rise: 1.2, inner: gallery ? deep * 0.8 : 0.8 });
        const top = growPlan(outer, gallery ? -deep * 0.8 : -0.8);
        if (o.dome === false) return void b.mat('lead').extrude(top, 2.2, { y: out * 0.1 + 1.1, taper: 0.25 });
        b.mat('lead').extrude(top, 0.9, { y: out * 0.1 + 1.15, taper: 0.86 });
        b.at(0, out * 0.1 + 1.9, 0, () => {
          lay(b, TOPKAPI.wall).cylinder(r, 1.1, { segments: b.lod ? 8 : 16, flat: true, caps: false });
          b.at(0, 1.05, 0, () => leadDome(b, { r: r * 1.02, rise: r * 0.72, alem: 2.2 }));
        });
      });
      b.light([0, h * 0.6, 0], { color: '#ffcf90', intensity: 220, range: 16, when: 'night' });
    });
    b.anchor('door.main', [0, 0, -(octagon ? w : d) / 2 - 0.9 - stairsDepth(terrace) - 0.8]);
  });
}

/** Gilded bower of the terrace where the sultan broke his fast: ridged metal vault on four slender columns. Centred, y = 0 is the terrace. */
export function iftarBower(b: ModelBuilderApi): void {
  const w = 3, d = 2.2, h = 3;
  for (const x of [1, -1]) for (const z of [1, -1]) {
    b.collideCylinder(0.12, h, { x: (x * w) / 2, z: (z * d) / 2 });
    if (b.lod < 2) b.mat('brass', '#c79c46').lathe([[0.14, 0], [0.14, 0.12], [0.06, 0.22], [0.05, h - 0.35], [0.12, h - 0.1], [0.12, h]], { x: (x * w) / 2, z: (z * d) / 2, segments: 8, caps: false });
  }
  b.mat('gold').at(0, h, 0, () => {
    b.box(w + 0.7, 0.16, d + 0.7).box(w + 0.3, 0.2, d + 0.3, { y: 0.16 });
    b.at(0, 0.36, 0, () => b.warp((x, y, z) => [x * 1, y, z * (d / w)], () => b.dome((w + 0.3) / 2, { rise: 1.25, ribs: b.lod ? 0 : 12, segments: b.lod ? 8 : 24 })));
    if (b.lod < 2) b.at(0, 1.6, 0, () => alem(b, 0.8));
  });
  if (b.detail) b.balustrade([[w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2], [-w / 2, 0, d / 2]], { style: 'bars', h: 0.8 });
}

/** Tower of Justice: plain masonry shaft, tall belvedere storey with pilasters and arched windows, and a pointed lead spire; 42 m. Centred. */
export function towerOfJustice(b: ModelBuilderApi, o: { h?: number; w?: number } = {}, shared?: Parts): void {
  const h = o.h ?? 42, w = o.w ?? 7.4, shaft = h * 0.45, bel = h * 0.215, neck = h * 0.05, top = shaft + bel + neck;
  withParts(b, shared, (parts) => {
    lay(b, TOPKAPI.wall).box(w, shaft, w, { skip: 'b' }).collideBox(w, h * 0.7, w);
    for (const e of edges(rectPlan(w, w))) parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => {
      if (b.detail) for (const [x, y] of [[1.2, 0.35], [-1.3, 0.58], [0.2, 0.8]] as const) b.window(0.7, 1.5, { x, y: shaft * y, z: -0.02, trim: 'limestone-pale', surround: 0.14 });
      const storey: PalaceStorey = { h: bel, sill: 1.5, course: 1.3, grand: true, between: 'pilaster', order: 'ionic', window: { kind: 'arched', w: 1.35, h: bel - 4.2 } };
      parts.at(b, { x: 0, y: shaft, z: 0 }, () => {
        if (b.lod === 2) lay(b, TOPKAPI.trim).box(w, bel, 0.3, { z: 0.15 });
        palaceFront(b, { w: w, bays: 3, stone: TOPKAPI, storeys: [storey], courses: false }, parts);
      });
    });
    const plan = rectPlan(w, w);
    b.at(0, shaft - 0.4, 0, () => entablature(b, { plan, h: 0.8, kind: 'course', out: 0.5, stone: TOPKAPI.trim }));
    b.at(0, shaft + bel - 1.3, 0, () => entablature(b, { plan, h: 1.3, out: 0.8, dentils: true, stone: TOPKAPI.trim }));
    lay(b, TOPKAPI.trim).box(w * 0.86, neck, w * 0.86, { y: shaft + bel, skip: 'b' });
    b.mat('lead').quad([-w / 2, shaft + bel, w / 2], [w / 2, shaft + bel, w / 2], [w / 2, shaft + bel, -w / 2], [-w / 2, shaft + bel, -w / 2]);
    b.at(0, top, 0, () => {
      // Lead spire: swept foot, then a slender eight-sided needle.
      const rest = h - top - 1.8, k = w * 0.62;
      b.mat('lead').lathe([[k * 1.05, 0], [k * 1.05, 0.25], [k * 0.7, rest * 0.16], [k * 0.5, rest * 0.34], [k * 0.22, rest * 0.72], [0.08, rest]], { segments: 8, flat: true, caps: false, start: Math.PI / 8 });
      if (b.lod < 2) b.at(0, rest, 0, () => alem(b, 1.8));
    });
    b.light([0, shaft - 3, -w], { color: '#ffd9a3', intensity: 500, range: 30, when: 'night', direction: [0, 0.9, 0.45], angle: 0.7 });
  });
}

/** Kitchens of Topkapı: arcade under a wide eave, a row of domed halls and behind it the forest of tall chimneys. Along x, arcade towards -Z. */
export function palaceKitchens(b: ModelBuilderApi, o: { halls?: number; hall?: number; gallery?: boolean } = {}, shared?: Parts): void {
  const n = o.halls ?? 10, u = o.hall ?? 8.4, L = n * u, d = 17, h = 7.2;
  withParts(b, shared, (parts) => {
    lay(b, TOPKAPI.wall).box(L, h, d, { skip: 'b' }).collideBox(L, h, d);
    for (const [ry, z, bays] of [[0, -d / 2, n], [Math.PI, d / 2, n * 2]] as const) parts.at(b, { x: 0, z, ry }, () => palaceFront(b, { w: L, bays, stone: TOPKAPI, storeys: [
      { h: 4.3, sill: 1, course: 0, window: { kind: 'grille', w: 1.3, h: 2.1 } }, { h: h - 4.3, sill: 0.5, course: 0.4, window: { kind: 'arched', w: 0.9, h: 1.5 } }] }, parts));
    b.mat('lead').quad([-L / 2, h, d / 2], [L / 2, h, d / 2], [L / 2, h, -d / 2], [-L / 2, h, -d / 2]);
    for (let i = 0; i < n; i++) {
      const x = L / 2 - (i + 0.5) * u;
      if (b.lod === 2) { b.mat('lead').dome(u * 0.4, { x, y: h, z: -d * 0.24, rise: u * 0.4, segments: 6 }); }
      else parts.add(`kitchen-dome${u}`, { x, y: h, z: -d * 0.24 }, () => {
        littleDome(b, u * 0.4, { drum: 0.9, alem: false, rise: u * 0.3 });
        // Open lantern that lets the steam out.
        lay(b, TOPKAPI.trim).cylinder(0.62, 1.1, { y: u * 0.36, segments: 6, flat: true }).mat('lead').cone(0.85, 1.1, { y: u * 0.36 + 1.1, segments: 6, flat: true });
      });
      parts.add(`kitchen-chimney${u}`, { x, y: h, z: d * 0.24 }, () => {
        // Pyramid over the hearths, then a tapering stack with slots under a cap.
        const s = b.lod === 0 ? 8 : 6;
        lay(b, TOPKAPI.wall).cylinder(u * 0.45, u * 0.42, { top: 1.25, segments: s, flat: true, caps: false });
        b.mat('brick-old', '#cbb596').cylinder(1.25, 9.5, { y: u * 0.42, top: 0.85, segments: s, flat: true, caps: false });
        lay(b, TOPKAPI.trim).cylinder(1.08, 0.3, { y: u * 0.42 + 8.1, segments: s, flat: true });
        if (b.detail) b.mat('black').ring(8, 0.9, () => b.quad([0.14, u * 0.42 + 8.5, 0.0], [-0.14, u * 0.42 + 8.5, 0.0], [-0.14, u * 0.42 + 9.3, 0.0], [0.14, u * 0.42 + 9.3, 0.0]), { start: Math.PI / 8 });
        b.mat('lead').cone(1.12, 1.3, { y: u * 0.42 + 9.5, segments: s, flat: true });
      });
    }
    if (o.gallery !== false) parts.at(b, { x: 0, z: -d / 2 - 4 }, () => {
      const bays = Math.round(L / 4), eave = 5.6;
      arcade(b, { bays, bay: L / bays, columnH: 3.2, top: eave, depth: 0.6, stone: 'limestone', colors: ['#e6dcc6', '#a8644e'] }, parts);
      const roof = (x0: number, x1: number, z0: number, y0: number, z1: number, y1: number): void => void b.mat('lead').quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]);
      roof(L / 2 + 0.6, -L / 2 - 0.6, -1.9, eave - 0.25, 4, eave + 1.2);
      b.mat('wood-painted', '#b98f4d').quad([L / 2 + 0.6, eave - 0.02, 4], [-L / 2 - 0.6, eave - 0.02, 4], [-L / 2 - 0.6, eave - 0.45, -1.9], [L / 2 + 0.6, eave - 0.45, -1.9]);
      b.mat('wood-painted', '#d9b262').box(L + 1.2, 0.24, 0.06, { y: eave - 0.47, z: -1.9 });
    });
    b.anchor('door.main', [0, 0, -d / 2 - 6]);
  });
}

/** Middle gate of Topkapı (Gate of Salutation): two octagonal towers with pointed lead caps beside a battlemented gatehouse. Passage along z, centred. */
export function twinTowerGate(b: ModelBuilderApi, o: { h?: number; w?: number } = {}, shared?: Parts): void {
  const h = o.h ?? 10.5, w = o.w ?? 11, d = 7, r = 2.9, dw = 4, dh = 5.6, s = TOPKAPI;
  withParts(b, shared, (parts) => {
    lay(b, s.wall).arch(dw, dh, d, { shape: 'pointed', pier: (w - dw) / 2, top: h - dh });
    for (const x of [1, -1]) {
      b.collideBox((w - dw) / 2, h, d, { x: (x * (w + dw)) / 4 });
      parts.at(b, { x: x * (w / 2 + r * 0.8), z: -d / 2 + 0.6 }, () => {
        const plan = polygonOutline(8, r), H = h + 4.2;
        lay(b, s.wall).extrude(plan, H, { caps: 'none' }).collideCylinder(r, H);
        if (b.lod < 2) for (const y of [h * 0.45, H - 0.5]) b.at(0, y, 0, () => entablature(b, { plan, h: 0.5, kind: 'course', stone: s.trim }));
        if (b.detail) b.ring(4, r + 0.02, () => { b.window(0.8, 1.7, { y: H - 3.4, trim: 'limestone-pale', surround: 0.15 }); b.window(0.5, 1.2, { y: 2.6, trim: 'limestone-pale', surround: 0.12 }); }, { start: Math.PI / 2 });
        b.mat('lead').cylinder(r * 1.18, 6.6, { y: H, top: 0.06, segments: 8, flat: true });
        if (b.lod < 2) b.at(0, H + 6.5, 0, () => alem(b, 1.6));
      });
    }
    const plan = rectPlan(w, d);
    parts.at(b, { x: 0, y: h, z: 0 }, () => crestRow(b, { plan, h: 1.3, step: 1.4, t: 0.6, stone: s.trim }, parts));
    b.at(0, h - 0.6, 0, () => entablature(b, { plan, h: 0.55, kind: 'course', stone: s.trim }));
    if (b.lod === 2) return;
    b.at(0, 0, -d / 2, () => {
      inscription(b, 4.6, 1.4, { y: dh + 1.1, z: -0.06 });
      for (const x of [1, -1]) b.at(x * (dw / 2 + 0.35), 0, -0.05, () => classicColumn(b, { h: dh * 0.72, r: 0.2, order: 'tuscan', engaged: true, shaft: s.shaft, trim: s.trim }));
    });
    b.mat('iron-black', '#2c3a33');
    for (const x of [1, -1]) b.at({ x: (x * dw) / 2, z: -0.5, ry: x > 0 ? Math.PI / 2 + 0.2 : Math.PI / 2 - 0.2 }, () => b.box(dw / 2, dh * 0.62, 0.14, { x: dw / 4 }));
    b.light([0, dh * 0.8, 0], { color: '#ffcf90', intensity: 160, range: 12, when: 'night' });
  });
}
