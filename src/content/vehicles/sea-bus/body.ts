import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  companionway, dip, ensign, helmDesk, helmSeat, house, hull, hullColliders, hullForm, lifeRaft, lifeRing, mast, navigationLights,
  radar, railing, satDome, searchlight, shell, type ShellRow,
} from '@kit/boat/index.ts';

/** Height of the passenger deck, where the gangway of the `ferries` module lands. */
export const DECK = 1.5;
/** Roof of the saloon and floor of the upper deck. */
const ROOF = 4.1;
export const HELM: [number, number, number] = [0, ROOF + 0.55, -6.2];

const WHITE = '#f4f3ee', BLUE = '#155d9c', CORAL = '#e4533a', DARK = '#1c2a38';

/** Painted band along both sides: corners as [z, y] on the wall at |x|. */
function band(b: ModelBuilderApi, paint: string, x: number, corners: readonly Vec2[]): void {
  dip(b, paint).mirrorX((m) => m.polygon(corners.map(([z, y]): Vec3 => [x, y, z]).reverse()));
}

function hulls(b: ModelBuilderApi): void {
  const form = hullForm({ length: 36, beam: 2.8, draft: 1.3, freeboard: 1.35, bowRise: 0.85, sheerBow: 0.3, entry: 0.46, bowShape: 0.85, rake: 2.8, stem: 0.7, transom: 0.95, transomFoot: -0.7, fullness: 3.6, flare: 0.12 });
  for (const s of [1, -1]) b.at({ x: s * 3.65 }, (m) => {
    hull(m, form, { side: WHITE, bottom: DARK, boot: { paint: BLUE, height: 0.34 }, stripe: { paint: CORAL, height: 0.12, below: 0.5 } });
    hullColliders(m, form, DECK - 0.08, 2);
    // Water jet in the transom instead of a screw.
    if (m.lod < 2) dip(m, '#3a4148').at({ y: -0.35, z: 18, rx: Math.PI / 2 }, (t) => t.cylinder(0.45, 0.45, { top: 0.32, segments: 10 }));
  });
  const plan: Vec2[] = [[-3.4, -14], [3.4, -14], [5.05, -10.5], [5.05, 17.9], [-5.05, 17.9], [-5.05, -10.5]];
  dip(b, WHITE).extrude(plan, 0.7, { y: DECK - 0.7 }).collideBox(10.1, 0.7, 28.4, { y: DECK - 0.7, z: 3.7 }).collideBox(6.8, 0.7, 3.5, { y: DECK - 0.7, z: -12.25 });
  dip(b, '#56707c').extrude(plan.map(([x, z]) => [x * 0.985, z * 0.99] as Vec2), 0.015, { y: DECK, caps: 'top' });
}

/** Rows of blue seats that one sees through the windows. */
function saloonSeats(b: ModelBuilderApi): void {
  let n = 0;
  for (let z = -8.4; z <= 11; z += 1.15) for (const x of [-4, -3.4, -1.5, -0.9, -0.3, 0.3, 0.9, 1.5, 3.4, 4]) {
    // The gate and the stairs stay free.
    if (Math.abs(z - 4) < 1.3 && Math.abs(x) > 3) continue;
    b.anchor(`sit.${++n}`, [x, DECK + 0.45, z]);
    if (!b.detail) continue;
    dip(b, '#24579a').box(0.52, 0.12, 0.46, { x, y: DECK + 0.33, z, skip: 'b' }).box(0.52, 0.72, 0.1, { x, y: DECK + 0.45, z: z + 0.25, skip: 'b' });
    dip(b, '#e9e6dc').box(0.3, 0.16, 0.012, { x, y: DECK + 0.99, z: z + 0.19, skip: 'blrk' });
  }
}

function saloon(b: ModelBuilderApi): void {
  const plan: Vec2[] = [[-4.95, -10.6], [4.95, -10.6], [4.95, 13], [-4.95, 13]];
  b.at({ y: DECK }, (m) => house(m, {
    plan, h: ROOF - DECK - 0.14, paint: WHITE, frame: DARK, interior: '#d8d6ce', glass: 'glass', collide: true,
    windows: { w: 1.7, h: 1.15, sill: 0.85, gap: 0.14 }, doors: [{ x: 4.95, z: 4, w: 1.7, h: 2.1 }, { x: -4.95, z: 4, w: 1.7, h: 2.1 }, { x: 0, z: 13, w: 1.6 }],
    roof: { overhang: 0.14, thickness: 0.14, paint: WHITE, edge: BLUE },
  }));
  if (b.lod < 2) saloonSeats(b);
  // Raked bow of the saloon with its own windscreen.
  const nose: ShellRow[] = [[-14.6, 2.9, 2.5, DECK, DECK + 0.45], [-12.6, 4.5, 3.9, DECK, DECK + 1.7], [-10.55, 5.02, 4.9, DECK, ROOF]];
  shell(b, nose, { paint: WHITE, glass: 'glass-dark', band: [0.45, 0.82], from: -13.2, to: -10.8, collide: true });
  b.mat('glass-dark');
  for (let i = -2; i <= 2; i++) b.quad([i * 1.35 + 0.62, DECK + 1.86, -12.36], [i * 1.35 - 0.62, DECK + 1.86, -12.36], [i * 1.35 - 0.62, ROOF - 0.32, -10.85], [i * 1.35 + 0.62, ROOF - 0.32, -10.85]);
  // The sweep of the livery: a blue wave from the bow that rises to the stern, coral on top.
  band(b, BLUE, 5.01, [[-10.4, DECK + 0.06], [13, DECK + 0.06], [13, DECK + 1.7], [8.6, DECK + 0.72], [-10.4, DECK + 0.5]]);
  band(b, CORAL, 5.015, [[-10.4, DECK + 0.56], [8.5, DECK + 0.78], [13, DECK + 1.76], [13, DECK + 2.0], [8.2, DECK + 0.9], [-10.4, DECK + 0.66]]);
}

function upper(b: ModelBuilderApi): void {
  // Wheelhouse: forward-raked glass all round, a streamlined cap on top.
  const plan: Vec2[] = [[-1.7, -8.7], [1.7, -8.7], [2.9, -7.4], [2.9, -4.4], [-2.9, -4.4], [-2.9, -7.4]];
  b.at({ y: ROOF }, (m) => house(m, { plan, h: 2.25, paint: WHITE, frame: DARK, glass: 'glass', interior: '#cfcdc4', collide: true, windows: { w: 1.02, h: 1.15, sill: 0.82, gap: 0.08 }, doors: [{ x: 0, z: -4.4, w: 0.9 }], roof: { overhang: 0.55, thickness: 0.2, paint: WHITE, edge: CORAL } }));
  b.at({ y: ROOF, z: -7.5 }, (m) => helmDesk(m, { w: 2.6, paint: '#343a41', screens: 4 }));
  b.at({ y: ROOF, z: -6.1 }, (m) => helmSeat(m));
  b.anchor('seat.driver', HELM);
  // Upper saloon behind it, a long low streamlined house.
  shell(b, [[-4.4, 3.1, 2.9, ROOF, ROOF + 2.25], [3, 4, 3.6, ROOF, ROOF + 2.2], [7.8, 3.9, 3.3, ROOF, ROOF + 1.9], [9.6, 3.6, 2.4, ROOF, ROOF + 0.5]], { paint: WHITE, band: [0.34, 0.8], from: -3.8, to: 6.8, posts: 9, collide: true });
  // Engine casings with their exhausts and the radar arch.
  b.mirrorX((m) => {
    m.at({ x: 3.3, y: ROOF, z: 11.6 }, (c) => {
      dip(c, BLUE).box(1.3, 2.2, 2.6, { taper: [0.8, 0.6], shear: [0, 0.5], bevel: 0.08 });
      dip(c, CORAL).box(1.12, 0.22, 1.7, { y: 1.55, z: 0.36 });
      dip(c, DARK).cylinder(0.22, 0.7, { y: 2.1, z: 0.6, segments: 8 }).collideBox(1.3, 2.2, 2.6);
    });
    dip(m, WHITE).tube([[3.5, ROOF + 2.2, 1.8], [2.4, ROOF + 4.1, 3], [0, ROOF + 4.25, 3.1]], 0.16, { segments: 6 });
  });
  radar(b, [0, ROOF + 4.35, 3.1], { span: 2.6 });
  b.at({ y: ROOF + 4.3, z: 3.6 }, (m) => mast(m, { h: 3, r: 0.09, rake: 0.25, lamps: 2, radar: false }));
  b.mirrorX((m) => {
    m.at({ x: 1.5, y: ROOF + 2.25, z: -1 }, (d) => satDome(d, { r: 0.45 }));
    if (m.lod < 2) for (const z of [14.6, 16.2]) m.at({ x: 4.4, y: ROOF, z }, (r) => lifeRaft(r));
    railing(m, [[4.95, ROOF, -9.8], [4.95, ROOF, 12.9]], { collide: true, height: 1, spacing: 3 });
  });
  b.at({ x: 2.2, y: ROOF + 2.3, z: -6 }, (m) => searchlight(m, { r: 0.24, real: true }));
  railing(b, [[-4.95, ROOF, -9.8], [-3.6, ROOF, -10.5], [3.6, ROOF, -10.5], [4.95, ROOF, -9.8]], { collide: true, height: 1 });
}

function afterDeck(b: ModelBuilderApi): void {
  b.mirrorX((m) => railing(m, [[4.9, DECK, 13.1], [4.9, DECK, 17.8], [1.1, DECK, 17.8]], { collide: true, height: 1.1 }));
  b.at({ x: -3.6, y: DECK, z: 17.4, ry: Math.PI }, (m) => companionway(m, { w: 0.9, h: ROOF - DECK, run: 0.24, paint: 'steel', collide: true }));
  b.mirrorX((m) => m.at({ x: 4.98, y: DECK + 1.5, z: 11.5, ry: -Math.PI / 2 }, (t) => lifeRing(t)));
  if (b.detail) for (const z of [14.2, 15.6]) for (const x of [-1.6, 1.6]) {
    dip(b, '#24579a').box(2, 0.1, 0.45, { x, y: DECK + 0.38, z }).box(2, 0.55, 0.08, { x, y: DECK + 0.5, z: z + 0.25 });
    b.mat('steel').box(1.8, 0.38, 0.08, { x, y: DECK, z: z + 0.1 });
  }
  b.at({ y: DECK + 1.1, z: 17.85 }, (m) => ensign(m, { w: 1.6, staff: 2.2 }));
  b.anchor('exhaust', [0, 0.5, 18]);
}

/** The ship from 150 m on: the same outline out of a few blocks. */
function silhouette(b: ModelBuilderApi): void {
  hulls(b);
  if (b.lod === 1) {
    band(b, BLUE, 5.02, [[-10.4, DECK + 0.06], [13, DECK + 0.06], [13, DECK + 1.7], [8.6, DECK + 0.72], [-10.4, DECK + 0.5]]);
    for (let z = -9; z <= 11; z += 1.85) b.mirrorX((m) => dip(m, WHITE).box(0.02, 1.15, 0.16, { x: 5.03, y: DECK + 0.93, z, skip: 'lbk' }));
    b.mirrorX((m) => dip(m, WHITE).box(0.05, 0.07, 23, { x: 4.95, y: ROOF + 0.95, z: 1.5 }));
    dip(b, WHITE).cylinder(0.09, 3, { y: ROOF + 4.2, z: 3.4, segments: 5 }).tube([[3.5, ROOF + 2.2, 1.8], [0, ROOF + 4.25, 3.1], [-3.5, ROOF + 2.2, 1.8]], 0.16, { segments: 4 });
  }
  dip(b, WHITE).box(10, ROOF - DECK, 23.6, { y: DECK, z: 1.2, skip: 'b' }).box(9, 0.6, 3.6, { y: DECK, z: -12.4, taper: [0.7, 0.3], shear: [0, 1.2] });
  dip(b, 'window').box(10.04, 1.1, 23, { y: DECK + 0.95, z: 1.2, skip: 'tbfk' });
  dip(b, WHITE).box(5.6, 2.3, 4.2, { y: ROOF, z: -6.5 }).box(7.4, 2.1, 12.4, { y: ROOF, z: 1.8, taper: [0.85, 0.9] });
  b.mirrorX((m) => dip(m, BLUE).box(1.2, 2.2, 2.4, { x: 3.3, y: ROOF, z: 11.8, taper: 0.7 }));
}

export function drawSeaBus(b: ModelBuilderApi, far = false): void {
  if (far) return void b.node('body', [0, 0, 0], silhouette);
  // One node for everything: the fixed panes then are one draw call, not one per side.
  b.node('body', [0, 0, 0], (m) => {
    hulls(m);
    saloon(m);
    upper(m);
    afterDeck(m);
    navigationLights(m, { side: [3, ROOF + 2.6, -7.2], mast: [0, ROOF + 7.3, 4.3], stern: [0, DECK + 1.3, 17.9], r: 0.09 });
    for (const s of [1, -1]) {
      m.sign('YUNUS II', 3.8, 0.55, { x: s * 5.04, y: DECK + 0.34, z: -5.8, ry: (-s * Math.PI) / 2, background: BLUE, color: '#ffffff', font: 'sans', glow: 0.15 });
      m.sign('MARMARA DENİZ YOLLARI', 6, 0.42, { x: s * 4.02, y: ROOF + 0.33, z: 3, ry: (-s * Math.PI) / 2, background: WHITE, color: BLUE, font: 'sans', glow: 0.2 });
      m.at({ x: s * 4.2, y: 1.15, z: -8 }, (t) => dip(t, CORAL).box(0.06, 0.1, 3));
    }
    for (const z of [-7, 1, 9]) m.light([0, ROOF - 0.5, z], { color: '#ffe9c4', intensity: 22, range: 8 });
    m.light([0, ROOF - 0.4, 15.5], { color: '#ffe9c4', intensity: 30, range: 8 });
  });
}
