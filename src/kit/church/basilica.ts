import type { ModelBuilderApi } from '@contracts';
import { leadDome, minaret, ringPlaces } from '../ottoman/index.ts';
import { archFrame, bays, face, faces, openingPoints, pediment, type Surface, SURF, use } from './shapes.ts';
import { archDoor, type ArchWindow, archWindow, windowSet } from './windows.ts';

/** The domed basilica with half domes, buttress towers and minarets. */
export interface GreatBasilicaOptions {
  /** Radius of the main dome; the whole building scales with it. Hagia Sophia: 16.2. */
  domeR?: number;
  /** 4 = the four different ones, 2 = the western pair, 0 = a church before 1453. */
  minarets?: 0 | 2 | 4;
  /** Painted render of the walls. */
  render?: Surface;
}

const RENDER: Surface = ['plaster', '#c98f76'];
const BUTTRESS: Surface = ['plaster-worn', '#b9826c'];
const WINDOW: ArchWindow = { w: 1.5, h: 2.7, trim: SURF.pale, band: 0.24 };

/** Great domed basilica (Hagia Sophia type, dome 31 m wide, crown at 55.6 m). The west door faces -Z, centred under the dome. */
export function greatBasilica(b: ModelBuilderApi, o: GreatBasilicaOptions = {}): void {
  const k = (o.domeR ?? 16.2) / 16.2, render = o.render ?? RENDER;
  b.at({ s: k }, (c) => {
    core(c, render);
    for (const ry of [0, Math.PI]) c.at({ ry }, (h) => halfDomeEnd(h, render, ry === 0));
    for (const side of [-1, 1] as const) aisle(c, side, render);
    narthex(c, render);
    c.at({ z: 34, ry: Math.PI }, (a) => apse(a, render));
    const count = o.minarets ?? 4;
    if (count >= 2) for (const x of [-37.5, 37.5]) c.at(x, 0, -49, (m) => minaret(m, { height: 62, radius: 2.1, style: 'fluted', balconies: 1, base: 17 }));
    if (count === 4) {
      c.at(-38, 0, 38, (m) => minaret(m, { height: 60, radius: 2, style: 'brick', stone: 'brick', balconies: 1, base: 22 }));
      c.at(38, 0, 38, (m) => minaret(m, { height: 61, radius: 1.55, style: 'classical', balconies: 1, base: 18 }));
    }
    c.anchor('door.main', [0, 0, -57]);
  });
}

/** Square base under the dome, the drum of forty windows and the north and south tympana. */
function core(b: ModelBuilderApi, render: Surface): void {
  use(b, render).box(36, 38, 36, { skip: 'b' }).collideBox(36, 38, 36);
  // Stepped collar between the square and the round.
  use(b, render).box(34, 1.6, 34, { y: 38, skip: 'b' });
  use(b, SURF.lead).box(34.6, 0.3, 34.6, { y: 39.6 });
  b.cylinder(18, 1.4, { y: 39.9, top: 17.6, segments: 40, caps: false });
  const base = 41.3, r = 16.6;
  use(b, render).cylinder(r, 3.1, { y: base, segments: 40, caps: false });
  const ring = ringPlaces(40, r + 0.02);
  if (b.lod < 2) {
    b.instances(ring.map((p) => ({ ...p, y: base + 0.3 })), (c) => archWindow(c, { w: 1.25, h: 2.3, trim: SURF.pale, band: 0.15, sill: false }));
    b.instances(ringPlaces(40, r + 0.55, { start: Math.PI / 2 + Math.PI / 40 }).map((p) => ({ ...p, y: base })), (c) => {
      use(c, render).box(0.85, 3.1, 1.5, { skip: 'bk' });
      use(c, SURF.lead).roof('shed', 1.05, 1.7, 0.9, { y: 3.1, overhang: 0 });
    });
  }
  b.at(0, base + 3.1, 0, (c) => leadDome(c, { r: 16.3, rise: 11.2, ribs: 40, alem: 0, segments: 80 }));
  b.at(0, base + 14.2, 0, finial);

  // North and south: a great arch with its window wall.
  for (const side of [-1, 1]) b.at({ x: side * 18, ry: (-side * Math.PI) / 2 }, (c) => {
    use(c, render);
    archFrame(c, 29, 37.6, 'round', 2.2, 1.3, 0, 0, 0);
    use(c, SURF.lead);
    archFrame(c, 33.4, 40.2, 'round', 0.5, 1.6, 0, 0, 0);
    windowSet(c, { ...WINDOW, w: 2.1, h: 4 }, bays(27, 7).map((x) => ({ x, y: 24.5, z: -0.05 })));
    windowSet(c, { ...WINDOW, w: 2, h: 3.4 }, bays(18, 5).map((x) => ({ x, y: 30.6, z: -0.05 })));
    for (const x of [-3.2, 0, 3.2]) archWindow(c, { ...WINDOW, w: 1.8, h: x ? 1.9 : 2.3 }, x, 34.8, -0.05);
  });
}

function finial(b: ModelBuilderApi): void {
  use(b, SURF.gold);
  if (b.lod === 2) return void b.cone(0.5, 3.6, { segments: 3, caps: false });
  b.lathe([[0.7, 0], [0.25, 0.5], [0.8, 1.2], [0.15, 1.9], [0.45, 2.4], [0.1, 2.9], [0.08, 3.6], [0, 3.6]], { segments: 10, caps: false });
  b.at(0, 4.2, 0, (c) => c.torus(0.6, 0.11, { segments: 14, start: -0.9, sweep: Math.PI * 1.55 }));
}

/** Half drum with windows and half dome, bulging to -Z from a wall at its frame origin. */
function halfDrum(b: ModelBuilderApi, render: Surface, r: number, h: number, windows: number, rise: number, spec: ArchWindow = WINDOW): void {
  const n = b.lod === 2 ? 4 : windows, s = 2 * r * Math.tan(Math.PI / (2 * n));
  for (let i = 0; i < n; i++) b.at({ ry: -Math.PI / 2 + (Math.PI * (i + 0.5)) / n }, (c) => {
    use(c, render);
    face(c, [[-s / 2, 0], [-s / 2, h], [s / 2, h], [s / 2, 0]], 0, 0, -r);
    if (c.lod === 2) return;
    archWindow(c, { ...spec, w: Math.min(spec.w, s * 0.55), h: Math.min(spec.h, h * 0.7) }, 0, h * 0.14, -r);
    use(c, SURF.pale).box(s + 0.2, 0.35, 0.5, { y: h - 0.2, z: -r - 0.05, skip: 'k' });
    use(c, render).box(0.6, h * 0.92, 0.8, { x: s / 2, z: -r * 1.005, skip: 'bk' });
  });
  b.at(0, h + 0.1, 0, (c) => leadDome(c, { r: r * 1.015, rise, half: true, alem: 0, ribs: Math.round(r * 2.4), segments: 48 }));
}

/** West or east end: the half dome on its wall and the two exedrae under its corners. */
function halfDomeEnd(b: ModelBuilderApi, render: Surface, west: boolean): void {
  b.at({ z: -18 }, (c) => {
    use(c, render);
    c.at(0, 0, 0, () => halfCylinder(c, 16.4, 30));
    c.at(0, 30, 0, (d) => halfDrum(d, render, 16.2, 3.4, 15, 8.6, { ...WINDOW, w: 1.7 }));
  });
  for (const sx of [-1, 1]) b.at({ x: sx * 11.5, z: -28.5, ry: -sx * 0.75 }, (c) => {
    use(c, render);
    halfCylinder(c, 6.6, 22);
    c.at(0, 22, 0, (d) => halfDrum(d, render, 6.5, 3, 5, 3.6, { ...WINDOW, w: 1.2 }));
  });
  if (!west) return;
  // The great west window above the narthex roof.
  b.at({ z: -34.6 }, (c) => archWindow(c, { w: 7.5, h: 8.5, trim: SURF.marble, band: 0.8, bars: [4, 4] }, 0, 19.5, 0));
}

/** Upright half cylinder bulging to -Z. */
function halfCylinder(b: ModelBuilderApi, r: number, h: number): void {
  const n = b.lod === 2 ? 4 : b.lod ? 8 : 16;
  const at = (i: number) => [-r * Math.cos((Math.PI * i) / n), -r * Math.sin((Math.PI * i) / n)] as const;
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i), at(i + 1)];
    b.quad([p[0], 0, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [q[0], 0, q[1]]);
  }
}

/** Aisle with gallery, and the two buttress towers that hold the dome from this side. */
function aisle(b: ModelBuilderApi, side: 1 | -1, render: Surface): void {
  const x = side * 26, h = 21;
  use(b, render).box(16, h, 68, { x, skip: 'b' }).collideBox(16, h, 68, { x });
  if (b.lod < 2) use(b, SURF.pale).box(16.8, 0.5, 68.8, { x, y: h - 0.3 });
  use(b, SURF.lead).roof('hip', 16, 68, 2.6, { x, y: h + 0.2, overhang: 0.4 });
  b.at({ x: side * 34, ry: (-side * Math.PI) / 2 }, (c) => {
    for (const [from, to] of [[-33, -21], [-11, 11], [21, 33]] as const) {
      const n = Math.max(3, Math.round((to - from) / 3.3)), xs = bays(to - from, n).map((v) => v + (from + to) / 2);
      windowSet(c, { ...WINDOW, bars: [3, 4] }, xs.map((v) => ({ x: v, y: 4, z: -0.02 })));
      windowSet(c, WINDOW, xs.map((v) => ({ x: v, y: 10, z: -0.02 })));
      windowSet(c, { ...WINDOW, w: 1.3, h: 2.2 }, xs.map((v) => ({ x: v, y: 16, z: -0.02 })));
    }
  });
  // Buttress towers: three setbacks, each with a little lead roof.
  for (const z of [-16.5, 16.5]) {
    const steps: Array<[out: number, height: number, depth: number]> = [[41, 19, 8.6], [38, 29, 8], [31, 36.5, 7]];
    for (const [out, height, depth] of steps) {
      const w = out - 18, cx = side * (18 + w / 2);
      use(b, BUTTRESS).box(w, height, depth, { x: cx, z, skip: 'b' });
      if (b.lod < 2) use(b, SURF.pale).box(w + 0.5, 0.4, depth + 0.5, { x: cx, y: height - 0.2, z });
      use(b, SURF.lead).roof('hip', w, depth, 1.5, { x: cx, y: height + 0.1, z, overhang: 0.25 });
    }
    b.collideBox(23, 19, 8.6, { x: side * 29.5, z });
    b.at({ x: side * 41, z, ry: (-side * Math.PI) / 2 }, (c) => {
      for (const y of [3, 9, 14]) for (const bx of [-2, 2]) archWindow(c, { ...WINDOW, w: 1.1, h: 2 }, bx, y, -0.02);
    });
  }
  // Ottoman entrance porch on the flank.
  if (side < 0) b.at({ x: -34, ry: Math.PI / 2 }, (c) => archDoor(c, 2.6, 4.4, { head: 'pointed', trim: SURF.marble }));
}

/** Inner and outer narthex with the raking buttresses of the west front. */
function narthex(b: ModelBuilderApi, render: Surface): void {
  use(b, render).box(66, 18, 13, { z: -40.5, skip: 'b' }).collideBox(66, 18, 13, { z: -40.5 });
  if (b.lod < 2) use(b, SURF.pale).box(66.8, 0.5, 13.8, { y: 17.8, z: -40.5 });
  use(b, SURF.lead).roof('hip', 66, 13, 2.2, { y: 18.2, z: -40.5, overhang: 0.3 });
  b.at({ z: -47 }, (c) => windowSet(c, { ...WINDOW, w: 2, h: 3.4, bars: [3, 3] }, bays(60, 11).map((x) => ({ x, y: 12, z: -0.02 }))));
  use(b, render).box(58, 8.5, 7, { z: -50.5, skip: 'b' }).collideBox(58, 8.5, 7, { z: -50.5 });
  use(b, SURF.lead).roof('hip', 58, 7, 1.6, { y: 8.6, z: -50.5, overhang: 0.3 });
  b.at({ z: -54 }, (c) => {
    for (const x of bays(50, 5)) archDoor(c, x === 0 ? 3.6 : 2.6, x === 0 ? 5.6 : 4.6, { trim: SURF.marble, leaf: ['wood-dark', '#6a4a30'] }, x);
    windowSet(c, { ...WINDOW, w: 1.4, h: 2.4 }, [-27, -15, -5, 5, 15, 27].map((x) => ({ x, y: 2.5, z: -0.02 })));
  });
  // Four raking buttresses carry the western wall.
  for (const x of [-20, -10, 10, 20]) {
    use(b, BUTTRESS).box(3, 14, 3.4, { x, z: -55.5, skip: 'b' }).collideBox(3, 14, 3.4, { x, z: -55.5 });
    use(b, SURF.lead).roof('shed', 3.2, 3.6, 2.4, { x, y: 14.1, z: -55.5, overhang: 0.1 });
    use(b, BUTTRESS).box(2.4, 3.4, 7, { x, y: 12.6, z: -50.5, skip: 'bt' });
    use(b, SURF.lead).roof('shed', 2.6, 7, 2.2, { x, y: 16, z: -50.5, overhang: 0.1 });
  }
  if (b.lod < 2) use(b, render), pediment(b, 14, 3.5, 0, 18, -47.05);
}

function apse(b: ModelBuilderApi, render: Surface): void {
  const r = 9, n = b.lod === 2 ? 3 : 5, s = 2 * r * Math.tan(Math.PI / (2 * n));
  for (let i = 0; i < n; i++) b.at({ ry: -Math.PI / 2 + (Math.PI * (i + 0.5)) / n }, (c) => {
    use(c, render);
    face(c, openingPoints(s, 23, 'flat', 1), 0, 0, -r);
    for (const y of [4, 11, 17.5]) archWindow(c, { ...WINDOW, w: 2, h: 3.4 }, 0, y, -r);
    if (c.lod < 2) use(c, SURF.pale).box(s + 0.3, 0.5, 0.6, { y: 22.7, z: -r, skip: 'k' });
  });
  b.at(0, 23.1, 0, (c) => leadDome(c, { r: r * 1.03, rise: 5.5, half: true, alem: 0 }));
  b.collideCylinder(r * 0.95, 20);
  // Outer side walls of the east end.
  faces(b, 66, 0.2, (c) => {
    for (const x of bays(62, 16)) if (Math.abs(x) > 11) archWindow(c, WINDOW, x, 8, -0.05), archWindow(c, WINDOW, x, 14.5, -0.05);
  }, [0]);
}
