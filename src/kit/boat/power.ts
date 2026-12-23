import type { ModelBuilderApi, Vec3 } from '@contracts';
import { lerp } from '../../core/math/index.ts';
import { helmDesk } from './cabins.ts';
import { outboard, propeller } from './drives.ts';
import { ensign, railing, tyreFender } from './fittings.ts';
import { hullForm } from './hull.ts';
import { mirrored } from './layout.ts';
import { navigationLights, navLight, radar, searchlight } from './masts.ts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { bulwark, deck, hull, hullColliders, podSections, strake } from './skin.ts';
import { boatSeat, cleat, cushion, shell, sportWheel, windscreen } from './sleek.ts';

/** Sporty open speedboat, 7.2 m, for the driver and five guests: wrap-around windscreen, bow cushions, sun pad, two outboards. Body colour is `paint`, the bottom `paint-2`. */
export function speedboat(b: ModelBuilderApi, o: { length?: number; side?: Paint; accent?: Paint; bottom?: Paint; deck?: Paint; motors?: 1 | 2; seats?: Paint } = {}): void {
  const L = o.length ?? 7.2;
  const form = hullForm({
    length: L, beam: 2.5, draft: 0.46, freeboard: 0.86, bowRise: 0.22, sternRise: -0.12, sheerBow: 0.7, sheerStern: 0.5, entry: 0.66, bowShape: 0.76, rake: 2.5, stem: 0.8,
    transom: 0.93, transomFoot: -0.34, run: 0.4, flare: 0.5, chine: { height: 0.34, width: 0.87, bow: 0.5 },
  });
  const paint = o.side ?? 'paint', top = o.deck ?? 'white#f3f1ea', seats = o.seats ?? 'leather#efe9dc', accent = o.accent ?? 'paint-2';
  hull(b, form, { side: paint, bottom: o.bottom ?? 'white#e9e8e3', boot: { paint: accent, height: 0.07 }, stripe: { paint: accent, height: 0.07, below: 0.17 } });
  strake(b, form, { below: 0.03, radius: 0.032, paint: 'rubber#2a2b2e' });
  const wellFrom = -L * 0.13, wellTo = L * 0.4, floor = 0.05, bowFrom = -L * 0.33, bowTo = -L * 0.17, bowFloor = 0.62;
  const rim = (z: number): number => form.sheer(z) - 0.01;
  // Deck around two wells: the bow lounge and the cockpit.
  deck(b, form, {
    y: rim, inset: 0.02, camber: 0.05, paint: top,
    holes: [{ x: 0, z: (bowFrom + bowTo) / 2, w: 0.92, d: bowTo - bowFrom }, { x: 0, z: (wellFrom + wellTo) / 2, w: 1.84, d: wellTo - wellFrom }],
  });
  well(b, 0.92, bowFrom, bowTo, bowFloor, rim, top);
  well(b, 1.84, wellFrom, wellTo, floor, rim, top);
  hullColliders(b, form, floor, 3);
  b.mirrorX((m) => m.collideBox(0.2, 0.7, L * 0.55, { x: 1.05, y: 0, z: L * 0.14 }));
  b.collideBox(1.8, 0.75, L * 0.3, { y: 0, z: -L * 0.25 }).collideBox(2, 0.6, 0.5, { y: 0, z: L * 0.45 });
  windscreen(b, { w: 2.02, z: wellFrom - 0.32, depth: 1.05, h: 0.5, foot: (x, z) => rim(z) + 0.045 * Math.max(0, 1 - (x / 1.15) ** 2) });
  // Console, dash and seats.
  b.at({ y: rim(wellFrom) - 0.03, z: wellFrom - 0.02 }, (m) => {
    if (m.lod === 2) return;
    dip(m, 'leather#24262a').at({ rx: 0.35 }, (t) => t.box(1.86, 0.05, 0.3, { bevel: 0.015, z: 0.05 }));
    if (!m.detail) return;
    m.at({ x: 0.47, y: 0.02, z: 0.1, rx: 0.9 }, (t) => { t.mat('iron-black').box(0.6, 0.02, 0.2); for (const x of [-0.2, 0, 0.2]) t.mat('chrome').cylinder(0.07, 0.012, { x, y: 0.02, segments: 12 }).mat('white', '#20242a').cylinder(0.062, 0.004, { x, y: 0.032, segments: 12 }).mat('led-red').box(0.006, 0.002, 0.05, { x, y: 0.037, z: -0.02 }); });
  });
  sportWheel(b, [0.47, 0.84, wellFrom + 0.32]);
  if (b.detail) b.mat('chrome').tube([[0.86, 0.74, wellFrom + 0.32], [0.86, 0.92, wellFrom + 0.27]], 0.014, { segments: 5 }).mat('black').sphere(0.03, { x: 0.86, y: 0.9, z: wellFrom + 0.26, segments: 8 });
  for (const x of [0.47, -0.47]) b.at({ x, y: floor, z: wellFrom + 0.88 }, (m) => boatSeat(m, { paint: seats, accent: `leather#a5241f` }));
  const zb = wellTo - 0.32;
  cushion(b, 1.76, 0.4, 0.56, { y: floor, z: zb, paint: 'white#e9e6dd' });
  cushion(b, 1.76, 0.12, 0.54, { y: floor + 0.4, z: zb - 0.02, paint: seats });
  b.at({ y: floor + 0.5, z: zb + 0.24, rx: 0.15 }, (m) => cushion(m, 1.76, 0.36, 0.1, { paint: seats }));
  b.mirrorX((m) => { cushion(m, 0.32, 0.14, bowTo - bowFrom - 0.08, { x: 0.29, y: bowFloor, z: (bowFrom + bowTo) / 2, paint: seats }); });
  if (b.detail) dip(b, 'wood-deck#a37f55').box(1.8, 0.012, wellTo - wellFrom - 0.7, { y: floor, z: (wellFrom + wellTo) / 2 - 0.3, skip: 'b' });
  // Sun pad and swimming platforms at the stern.
  cushion(b, 1.7, 0.09, L * 0.075, { y: rim(L * 0.44), z: L * 0.443, paint: seats });
  b.mirrorX((m) => { m.mat('wood-deck', '#a37f55').box(0.62, 0.05, 0.5, { x: 0.72, y: 0.2, z: L / 2 + 0.24, bevel: 0.015 }); });
  // Wakeboard tower: a raked arch with racks, the mark of the sporty ones.
  if (b.lod < 2) {
    const foot = rim(0.4) + 0.02, z = 0.55;
    dip(b, '#202327').tube([[1.03, foot, z + 0.35], [0.93, foot + 0.82, z - 0.25], [0.78, foot + 0.98, z - 0.33], [-0.78, foot + 0.98, z - 0.33], [-0.93, foot + 0.82, z - 0.25], [-1.03, foot, z + 0.35]], 0.034, { segments: 7 });
    b.mirrorX((m) => m.tube([[1.03, foot, z - 0.5], [0.95, foot + 0.68, z - 0.15]], 0.026, { segments: 6 }));
    b.box(1.5, 0.03, 0.42, { y: foot + 1.0, z: z - 0.25, bevel: 0.01 });
    if (b.detail) b.mirrorX((m) => m.at({ x: 0.55, y: foot + 0.86, z: z - 0.4, rx: Math.PI / 2 }, (t) => t.mat('plastic', '#202327').cylinder(0.1, 0.24, { segments: 10 }).mat('chrome').cylinder(0.075, 0.01, { y: 0.24, segments: 10 })));
  }
  const n = o.motors ?? 2;
  for (let i = 0; i < n; i++) outboard(b, n === 1 ? 'motor' : `motor.${i + 1}`, [n === 1 ? 0 : i ? 0.36 : -0.36, 0.42, L / 2 + 0.04], { size: 0.95, paint: '#1c1e22', accent: '#c5c9cd' });
  if (b.detail) {
    b.mirrorX((m) => {
      cleat(m, [form.half(-L * 0.36, 0.9) - 0.12, rim(-L * 0.36) + 0.02, -L * 0.36]);
      cleat(m, [1.02, rim(L * 0.42), L * 0.45]);
      m.mat('chrome').tube([[0.12, rim(-L * 0.45) + 0.02, -L * 0.45], [0.3, rim(-L * 0.4) + 0.2, -L * 0.4], [0.68, rim(-L * 0.26) + 0.2, -L * 0.26], [0.85, rim(-L * 0.2) + 0.02, -L * 0.2]], 0.014, { segments: 5 });
      m.mat('led-white', '#dff1ff').box(0.05, 0.015, 0.02, { x: 0.905, y: floor + 0.12, z: 0.8 });
    });
    b.mat('chrome').box(0.1, 0.05, 0.3, { y: rim(form.bow) - 0.01, z: form.bow + 0.16, bevel: 0.015 });
  }
  navLight(b, [0.16, rim(form.bow + 0.5) + 0.03, form.bow + 0.55], 'green', { r: 0.028, real: 2 });
  navLight(b, [-0.16, rim(form.bow + 0.5) + 0.03, form.bow + 0.55], 'red', { r: 0.028, real: 2 });
  if (b.lod < 2) b.mat('chrome').tube([[0.95, rim(L * 0.42), L * 0.46], [0.95, rim(L * 0.42) + 0.8, L * 0.47]], 0.012, { segments: 5 });
  navLight(b, [0.95, rim(L * 0.42) + 0.8, L * 0.47], 'white', { r: 0.03 });
  b.light([0, 0.25, 0.9], { color: '#cfe6ff', intensity: 5, range: 3 });
  b.anchor('seat.driver', [0.47, floor + 0.43, wellFrom + 0.86]).anchor('seat.2', [-0.47, floor + 0.43, wellFrom + 0.86]);
  for (const [i, x] of [-0.58, 0, 0.58].entries()) b.anchor(`seat.${i + 3}`, [x, floor + 0.5, zb]);
  b.anchor('exhaust', [0, -0.3, L / 2 + 0.6]);
}

/** Walls and floor of a rectangular opening in a deck. */
function well(b: ModelBuilderApi, w: number, z0: number, z1: number, floor: number, rim: (z: number) => number, paint: Paint): void {
  if (b.lod === 2) return;
  const x = w / 2, up = 0.06;
  const [a, c] = [rim(z0) + up * 0.6, rim(z1) + up * 0.6];
  dip(b, paint).ao(0.8);
  b.quad([x, floor, z0], [x, floor, z1], [x, c, z1], [x, a, z0]).quad([-x, floor, z1], [-x, floor, z0], [-x, a, z0], [-x, c, z1]);
  b.quad([-x, floor, z0], [x, floor, z0], [x, a, z0], [-x, a, z0]).quad([x, floor, z1], [-x, floor, z1], [-x, c, z1], [x, c, z1]);
  b.quad([-x, floor, z1], [x, floor, z1], [x, floor, z0], [-x, floor, z0]).ao(1);
}

/** Jet ski for two, 3.3 m. Body colour is `paint`. */
export function jetSki(b: ModelBuilderApi, o: { side?: Paint; accent?: Paint } = {}): void {
  const form = hullForm({ length: 3.3, beam: 1.18, draft: 0.26, freeboard: 0.24, bowRise: 0.16, entry: 0.6, bowShape: 0.7, rake: 1.1, transom: 0.86, transomFoot: -0.16, flare: 0.3, chine: { height: 0.45, width: 0.85 } });
  const paint = o.side ?? 'paint', accent = o.accent ?? 'paint-2';
  hull(b, form, { side: paint, bottom: 'white#d9dadb' });
  strake(b, form, { below: 0, radius: 0.035, paint: 'rubber' });
  deck(b, form, { y: (z) => form.sheer(z), inset: 0, camber: 0.07, paint: accent });
  hullColliders(b, form, 0.28, 2);
  // Bonnet, saddle and footwells.
  dip(b, paint).loft(podSections([[-1.45, 0.08, 0.2, 0.46], [-1.1, 0.3, 0.18, 0.66], [-0.6, 0.36, 0.18, 0.86], [-0.28, 0.25, 0.18, 0.9], [-0.15, 0.17, 0.2, 0.74]], 2.8, b.detail ? 16 : 8));
  dip(b, 'leather#202226').loft(podSections([[-0.25, 0.1, 0.4, 0.62], [-0.1, 0.17, 0.3, 0.74], [0.35, 0.19, 0.25, 0.7], [0.6, 0.2, 0.25, 0.76], [1.05, 0.2, 0.25, 0.8], [1.25, 0.12, 0.3, 0.72]], 3, b.detail ? 14 : 8));
  if (b.lod < 2) {
    dip(b, accent).loft(podSections([[-1.3, 0.05, 0.48, 0.56], [-0.8, 0.14, 0.7, 0.84], [-0.4, 0.13, 0.82, 0.96]], 2.6, 10));
    b.node('wheel', [0, 0.9, -0.36], (m) => {
      dip(m, 'rubber').at({ rx: 0.5 }, (t) => t.box(0.14, 0.16, 0.1, { y: -0.03 }).tube([[-0.36, 0.05, 0.12], [-0.12, 0.1, 0], [0.12, 0.1, 0], [0.36, 0.05, 0.12]], 0.018, { segments: 6 }));
      m.mat('rubber').mirrorX((t) => t.tube([[0.08, 0.02, -0.02], [0.27, 0.08, -0.12]], 0.012, { segments: 4 }).box(0.13, 0.09, 0.03, { x: 0.3, y: 0.05, z: -0.13, bevel: 0.01 }).mat('chrome').box(0.11, 0.07, 0.004, { x: 0.3, y: 0.06, z: -0.098 }));
    });
    b.mirrorX((m) => m.mat('rubber', '#33353a').box(0.2, 0.02, 1.3, { x: 0.4, y: 0.31, z: 0.5 }));
    b.mat('steel').at({ y: -0.02, z: 1.66, rx: Math.PI / 2 }, (m) => m.lathe([[0.1, 0], [0.09, 0.12], [0.06, 0.14]], { segments: 10 }));
  }
  propeller(b, 'propeller', [0, -0.02, 1.62], { r: 0.07, paint: 'steel' });
  navLight(b, [0.12, 0.6, -1.12], 'green', { r: 0.02 });
  navLight(b, [-0.12, 0.6, -1.12], 'red', { r: 0.02 });
  b.anchor('seat.driver', [0, 0.72, 0.1]).anchor('seat.2', [0, 0.78, 0.75]).anchor('exhaust', [0, 0, 1.75]);
}

/** Rigid inflatable boat, 8.6 m, with console, straddle seats, radar arch and two outboards; by default the coast guard. */
export function rib(b: ModelBuilderApi, o: { length?: number; tube?: Paint; side?: Paint; text?: string; stripe?: Paint; blueLight?: boolean } = {}): void {
  const L = o.length ?? 8.6;
  const form = hullForm({ length: L - 0.5, beam: 2.2, draft: 0.5, freeboard: 0.42, bowRise: 0.4, sheerBow: 0.6, entry: 0.5, bowShape: 0.72, rake: 1.9, transom: 0.95, transomFoot: -0.35, flare: 0.3, chine: { height: 0.5, width: 0.88 } });
  const tubePaint = o.tube ?? 'rubber#e8622a', r = 0.27;
  hull(b, form, { side: o.side ?? PALETTE.white, bottom: '#e8e7e2' });
  deck(b, form, { y: 0.16, inset: 0, paint: '#8d9397' });
  hullColliders(b, form, 0.18, 2);
  const right = form.edge({ count: b.lod ? 8 : 16, y: (z) => form.sheer(z) }).filter((p) => p[2] > form.bow + 0.25).map((p): Vec3 => [p[0] + 0.06, p[1] + 0.12, p[2]]);
  const end = right[right.length - 1]!;
  const path = [[end[0], end[1], end[2] + 0.5] as Vec3, ...[...right].reverse(), [0, form.sheer(form.bow) + 0.14, form.bow + 0.02] as Vec3, ...mirrored(right), [-end[0], end[1], end[2] + 0.5] as Vec3];
  dip(b, tubePaint).tube(path, r, { segments: 12 });
  if (b.detail) {
    dip(b, 'rubber#2a2b2e').tube(path.map(([x, y, z]) => [x * 1.0 + Math.sign(x) * (r - 0.02), y, x === 0 ? z - r + 0.02 : z - (z < form.bow + 1.6 ? r * 0.6 : 0)] as Vec3), 0.045, { segments: 6 });
    b.mirrorX((m) => { m.at({ x: end[0], y: end[1], z: end[2] + 0.5, rx: Math.PI / 2 }, (t) => dip(t, tubePaint).cone(r, 0.4, { segments: 12 })); });
  }
  // Console with screen, three straddle seats, arch.
  b.at({ y: 0.16, z: -0.5 }, (m) => {
    dip(m, o.side ?? PALETTE.white).box(0.9, 0.95, 0.8, { bevel: 0.05, taper: [0.92, 0.7] }).collideBox(0.9, 1.5, 0.8);
    if (m.lod === 2) return;
    helmPanel(m);
    m.mat('glass', '#50666f').quad([0.42, 0.95, -0.24], [-0.42, 0.95, -0.24], [-0.36, 1.45, 0], [0.36, 1.45, 0]);
    m.mat('steel').tube([[0.43, 0.95, -0.24], [0.37, 1.46, 0], [-0.37, 1.46, 0], [-0.43, 0.95, -0.24]], 0.014, { segments: 5 });
  });
  sportWheel(b, [0, 1.12, 0.06], { r: 0.17 });
  for (const [i, [x, z]] of ([[0, 0.65], [-0.42, 1.55], [0.42, 1.55]] as const).entries()) {
    b.at({ x, y: 0.16, z }, (m) => {
      dip(m, o.side ?? PALETTE.white).box(0.34, 0.5, 0.62, { taper: 0.8 });
      cushion(m, 0.36, 0.14, 0.66, { y: 0.5, paint: 'leather#1f2226' });
      m.at({ y: 0.6, z: 0.32, rx: 0.12 }, (t) => cushion(t, 0.34, 0.32, 0.08, { paint: 'leather#1f2226' }));
      m.collideBox(0.36, 0.7, 0.7);
    });
    b.anchor(i ? `seat.${i + 1}` : 'seat.driver', [x, 0.8, z]);
  }
  const za = L * 0.37;
  if (b.lod < 2) {
    b.mat('steel').tube([[0.9, 0.3, za + 0.2], [0.82, 1.9, za + 0.05], [0.7, 2.05, za], [-0.7, 2.05, za], [-0.82, 1.9, za + 0.05], [-0.9, 0.3, za + 0.2]], 0.04, { segments: 7 });
    b.box(1.3, 0.03, 0.3, { y: 2.08, z: za });
  }
  radar(b, [0, 2.1, za], { span: 0.9 });
  if (o.blueLight ?? true) b.mirrorX((m) => m.mat('led-blue').cylinder(0.07, 0.12, { x: 0.5, y: 2.1, z: za, segments: 8 })).light([0, 2.3, za], { color: '#3a70ff', intensity: 14, range: 10, when: 'always' });
  for (const [i, x] of [-0.36, 0.36].entries()) outboard(b, `motor.${i + 1}`, [x, 0.5, form.stern + 0.03], { size: 0.92, paint: '#24272b' });
  // White hull band with a red slash, as the coast guard paints it.
  const text = o.text ?? 'SAHİL GÜVENLİK';
  if (text) for (const s of [1, -1]) b.sign(text, text.length * 0.17, 0.24, { x: s * (end[0] + r + 0.012), y: end[1] - 0.12, z: L * 0.12, ry: (-s * Math.PI) / 2, background: '#f1efe8', color: '#12315f', font: 'sans', glow: 0.1 });
  if (b.lod < 2 && text) b.mirrorX((m) => { for (const [i, c] of [o.stripe ?? '#c21f26', '#12315f'].entries()) dip(m, c).at({ x: end[0], y: end[1], z: -L * 0.045 - i * 0.24, rx: Math.PI / 2 }, (t) => t.cylinder(r + 0.006, i ? 0.1 : 0.2, { segments: 12, caps: false })); });
  navLight(b, [0.2, 1.22, -0.86], 'green', { r: 0.03, real: 2 });
  navLight(b, [-0.2, 1.22, -0.86], 'red', { r: 0.03, real: 2 });
  b.at({ y: 0.4, z: form.stern - 0.1 }, (m) => ensign(m, { w: 0.6, staff: 1.4 }));
  b.anchor('exhaust', [0, -0.3, L / 2 + 0.3]);
}

function helmPanel(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.at({ y: 0.88, z: 0.24, rx: 0.8 }, (m) => m.mat('iron-black').box(0.7, 0.03, 0.26).mat('neon', '#1d5e86').box(0.26, 0.004, 0.18, { x: -0.18, y: 0.03 }).box(0.26, 0.004, 0.18, { x: 0.18, y: 0.03 }));
}

/** Water taxi, 9.4 m: fast cabin boat for ten with big windows and a lit roof sign. */
export function waterTaxi(b: ModelBuilderApi, o: { side?: Paint; accent?: Paint; sign?: string } = {}): void {
  const L = 9.4;
  const form = hullForm({ length: L, beam: 2.9, draft: 0.6, freeboard: 0.85, bowRise: 0.35, entry: 0.55, bowShape: 0.75, rake: 2.2, transom: 0.92, transomFoot: -0.4, flare: 0.35, chine: { height: 0.42, width: 0.88 } });
  const side = o.side ?? '#f3b61f', accent = o.accent ?? '#17191c', rim = (z: number): number => form.sheer(z) - 0.02;
  hull(b, form, { side, bottom: accent, stripe: { paint: accent, height: 0.12, below: 0.12 } });
  strake(b, form, { below: 0.03, radius: 0.05, paint: 'rubber#2a2b2e' });
  deck(b, form, { y: rim, inset: 0.02, camber: 0.04, paint: PALETTE.white, holes: [{ x: 0, z: L * 0.36, w: 2.1, d: 1.5 }] });
  well(b, 2.1, L * 0.36 - 0.75, L * 0.36 + 0.75, 0.3, rim, PALETTE.white);
  hullColliders(b, form, 0.3, 3);
  const y = rim(0) - 0.05;
  shell(b, [[-L * 0.3, 0.7, 0.55, y + 0.12, y + 0.3], [-L * 0.13, 1.15, 0.95, y, y + 1.32], [L * 0.05, 1.22, 1.02, y, y + 1.4], [L * 0.27, 1.22, 1.05, y, y + 1.36]], { paint: PALETTE.white, band: [0.34, 0.82], from: -L * 0.16, posts: 4, door: true, collide: true });
  dip(b, accent).box(1.9, 0.05, 1.5, { y: y + 1.44, z: L * 0.1, bevel: 0.02 });
  b.sign(o.sign ?? 'DENİZ TAKSİ', 1.5, 0.26, { y: y + 1.5, z: L * 0.02, background: '#f3b61f', color: '#17191c', glow: 1 }).sign(o.sign ?? 'DENİZ TAKSİ', 1.5, 0.26, { y: y + 1.5, z: L * 0.02 + 0.08, ry: Math.PI, background: '#f3b61f', color: '#17191c', glow: 1 });
  if (b.lod < 2) dip(b, accent).box(1.56, 0.3, 0.06, { y: y + 1.48, z: L * 0.02 + 0.04 });
  cushion(b, 1.9, 0.4, 0.45, { y: 0.3, z: L * 0.36 + 0.5, paint: 'leather#3a3d42' });
  if (b.detail) {
    // Taxi chequers along the side.
    b.mirrorX((m) => {
      dip(m, accent);
      for (let i = 0; i < 24; i++) {
        const z = -1.7 + i * 0.22, h = 0.46 + (i % 2) * 0.12, at = (y: number, q: number): Vec3 => [form.half(q, y) + 0.012, y, q];
        m.quad(at(h, z + 0.22), at(h, z), at(h + 0.12, z), at(h + 0.12, z + 0.22));
      }
    });
  }
  railing(b, form.edge({ y: rim, inset: 0.14, from: form.bow + 0.5, to: -L * 0.1, count: 8 }), { height: 0.5, bars: 1, paint: PALETTE.steel });
  railing(b, mirrored(form.edge({ y: rim, inset: 0.14, from: form.bow + 0.5, to: -L * 0.1, count: 8 })), { height: 0.5, bars: 1, paint: PALETTE.steel });
  for (const [i, x] of [-0.4, 0.4].entries()) outboard(b, `motor.${i + 1}`, [x, 0.55, L / 2 + 0.03], { size: 1, paint: '#f1efe8', accent: '#17191c' });
  b.mirrorX((m) => { for (const z of [-1.5, 1, 3]) m.at({ x: form.half(z, 0.35) + 0.06, y: 0.42, z, ry: -Math.PI / 2 }, (t) => tyreFender(t, { r: 0.2, rope: 0.3 })); });
  navigationLights(b, { side: [1.1, y + 1.05, -L * 0.12], mast: [0, y + 1.9, L * 0.06], stern: [0, rim(L / 2) + 0.05, L / 2 - 0.1], r: 0.04 });
  b.at({ y: y + 1.44, z: -L * 0.06 }, (m) => searchlight(m, { r: 0.1 }));
  b.light([0, y + 1, 0.5], { color: '#ffe2b0', intensity: 14, range: 5 });
  b.anchor('seat.driver', [0.45, y - 0.1, -L * 0.03]).anchor('seat.2', [0, 0.7, L * 0.36 + 0.45]).anchor('exhaust', [0, -0.2, L / 2 + 0.5]);
}

/** Planing motor yacht, 14 to 40 m, with two glazed storeys, a flybridge and a bathing platform. */
export function motorYacht(b: ModelBuilderApi, o: { length?: number; side?: Paint; glass?: Paint; accent?: Paint } = {}): void {
  const L = o.length ?? 24, k = L / 24, B = 5.8 * k ** 0.8;
  const form = hullForm({ length: L, beam: B, draft: 1.3 * k, freeboard: 1.75 * k, bowRise: 0.95 * k, sternRise: -0.45 * k, sheerBow: 0.8, sheerStern: 0.25, entry: 0.55, bowShape: 0.75, rake: 5 * k, stem: 0.7, transom: 0.9, transomFoot: -0.5 * k, flare: 0.5, chine: { height: 0.42, width: 0.9 } });
  const side = o.side ?? PALETTE.white, accent = o.accent ?? PALETTE.navy, rim = (z: number): number => form.sheer(z) - 0.35 * k;
  hull(b, form, { side, bottom: accent, boot: { paint: '#c9ccd0', height: 0.05 } });
  bulwark(b, form, { deck: rim, paint: side, cap: 'wood-dark#8a5230', capWidth: 0.12 });
  deck(b, form, { y: rim, inset: 0.05, paint: 'wood-deck#b08e62' });
  hullColliders(b, form, rim, 4);
  // Long windows in the hull itself.
  b.mirrorX((m) => { dip(m, o.glass ?? 'window'); for (const [z0, z1] of [[-6, -1.5], [-0.8, 3.4]] as const) { const p = (z: number, t: number): Vec3 => { const y = lerp(0.95 * k, 1.3 * k, t); return [form.half(z * k, y) + 0.015, y, z * k]; }; const n = 4; for (let i = 0; i < n; i++) { const [a, c] = [lerp(z0, z1, i / n), lerp(z0, z1, (i + 1) / n)]; m.quad(p(c, 0), p(a, 0), p(a, 1), p(c, 1)); } } });
  const y0 = rim(0) - 0.06, y1 = y0 + 2.15 * k, w = B / 2 - 0.55 * k;
  shell(b, [[-7.6 * k, w * 0.45, w * 0.3, rim(-7.6 * k) - 0.1, rim(-7.6 * k) + 0.12], [-3.4 * k, w * 0.95, w * 0.8, y0, y1], [2 * k, w, w * 0.94, y0, y1], [5.6 * k, w, w * 0.94, y0, y1]], { paint: side, glass: o.glass, band: [0.34, 0.86], from: -4.2 * k, to: 5.2 * k, posts: 4, door: true, collide: true });
  // Flybridge floor reaches over the cockpit.
  dip(b, side).extrude([[-w * 0.55, -3.9 * k], [w * 0.55, -3.9 * k], [w * 1.04, -1.6 * k], [w * 1.06, 8 * k], [w * 0.8, 8.8 * k], [-w * 0.8, 8.8 * k], [-w * 1.06, 8 * k], [-w * 1.04, -1.6 * k]], 0.16 * k, { y: y1, bevel: 0.03 });
  const y2 = y1 + 0.16 * k;
  shell(b, [[-3.7 * k, w * 0.4, w * 0.36, y2 - 0.05, y2 + 0.08], [-2.1 * k, w * 0.8, w * 0.72, y2, y2 + 0.72 * k], [-1.7 * k, w * 0.82, w * 0.75, y2, y2 + 0.74 * k]], { paint: side });
  b.mat('glass-dark').mirrorX((m) => m.quad([w * 0.75, y2 + 0.7 * k, -1.6 * k], [0, y2 + 0.7 * k, -2.2 * k], [0, y2 + 1.1 * k, -1.9 * k], [w * 0.72, y2 + 1.1 * k, -1.3 * k]));
  railing(b, [[w, y2, -1 * k], [w, y2, 7.9 * k], [w * 0.75, y2, 8.6 * k], [-w * 0.75, y2, 8.6 * k], [-w, y2, 7.9 * k], [-w, y2, -1 * k]], { height: 0.85, bars: 2, paint: PALETTE.steel, collide: true });
  if (b.lod < 2) {
    dip(b, side);
    b.mirrorX((m) => m.at({ x: w * 0.82, y: y2, z: 3.1 * k, rx: 0.35 }, (t) => t.box(0.14 * k, 2 * k, 0.7 * k, { taper: [1, 0.7] })));
    dip(b, side).box(w * 1.75, 0.1, 3.8 * k, { y: y2 + 1.86 * k, z: 2.9 * k, bevel: 0.03 });
    radar(b, [0, y2 + 1.96 * k, 3.4 * k], { span: 1.2 * k });
    b.at({ y: y2, z: -0.7 * k }, (m) => { boatSeat(m, { w: 0.9, base: 0.4 }); });
    cushion(b, w * 1.4, 0.42, 1.6 * k, { y: y2, z: 6.6 * k, paint: 'leather#efe9dc' });
    cushion(b, w * 1.2, 0.35, 1.9 * k, { y: rim(-8.8 * k), z: -8.9 * k, paint: 'leather#efe9dc' });
    cushion(b, B * 0.7, 0.45, 0.7, { y: rim(L * 0.42), z: L * 0.44, paint: 'leather#efe9dc' });
    railing(b, [...form.stations(8, -0.485 * L, -1 * k).map((z): Vec3 => [form.half(z, form.sheer(z)) - 0.06, form.sheer(z), z])], { height: 0.65, bars: 1, paint: PALETTE.steel });
    railing(b, mirrored(form.stations(8, -0.485 * L, -1 * k).map((z): Vec3 => [form.half(z, form.sheer(z)) - 0.06, form.sheer(z), z])), { height: 0.65, bars: 1, paint: PALETTE.steel });
    b.at({ y: y2 + 0.55 * k, z: -1.3 * k }, (m) => helmDesk(m, { w: 1.4, h: 0.3, paint: side }));
  }
  dip(b, 'wood-deck#b08e62').box(B * 0.84, 0.12, 1.5 * k, { y: 0.35, z: L / 2 + 0.72 * k, bevel: 0.03 }).collideBox(B * 0.84, 0.12, 1.5 * k, { y: 0.35, z: L / 2 + 0.72 * k });
  b.mirrorX((m, s) => propeller(m, s > 0 ? 'propeller.1' : 'propeller.2', [1.1 * k, -0.9 * k, L * 0.45], { r: 0.4 * k }));
  navigationLights(b, { side: [w * 0.95, y1 - 0.1, -3.2 * k], mast: [0, y2 + 2.3 * k, 3 * k], stern: [0, form.sheer(L / 2), L / 2 - 0.05], r: 0.05 });
  b.light([0, y1 - 0.3, 7 * k], { color: '#ffe0b0', intensity: 25, range: 7 }).light([0, 0.1, L / 2 + 0.6], { color: '#4fb8ff', intensity: 25, range: 7 });
  b.at({ y: form.sheer(L / 2), z: L / 2 - 0.2 }, (m) => ensign(m, { w: 1.1 }));
  b.anchor('seat.driver', [0, y2 + 0.5, -0.7 * k]).anchor('sit.1', [0, y2 + 0.42, 6.6 * k]).anchor('exhaust', [0, 0.1, L / 2]);
}
