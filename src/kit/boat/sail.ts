import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { lerp } from '../../core/math/index.ts';
import { house, housePlan, portholes, shipsWheel } from './cabins.ts';
import { oar, propeller, rudder } from './drives.ts';
import { awning, ensign, lifeRing, railing } from './fittings.ts';
import { hullForm, type HullForm } from './hull.ts';
import { mirrored } from './layout.ts';
import { navigationLights } from './masts.ts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { bulwark, deck, hull, hullColliders, strake } from './skin.ts';
import { cushion, shell } from './sleek.ts';

/** Sail between three or four corners (tack, clew, head, throat) with a belly to starboard; both sides are drawn. */
export function sail(b: ModelBuilderApi, corners: readonly Vec3[], o: { belly?: number; paint?: Paint } = {}): void {
  const [tack, clew, head] = corners as [Vec3, Vec3, Vec3], throat = corners[3] ?? head;
  const n = [8, 4, 2][b.lod]!, belly = o.belly ?? 0.5;
  const mix = (p: Vec3, q: Vec3, t: number): Vec3 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
  const pos: number[] = [], idx: number[] = [];
  // Rows run from the foot to the head, columns from the luff to the leech.
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const p = mix(mix(tack, throat, i / n), mix(clew, head, i / n), j / n);
    pos.push(p[0] + belly * Math.sin((Math.PI * j) / n) * Math.sin(Math.PI * Math.min(1, 0.15 + (i / n) * 0.85)), p[1], p[2]);
    if (i < n && j < n) { const a = i * (n + 1) + j; idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
  }
  dip(b, o.paint ?? 'fabric#f3efe4').mesh(pos, idx).mesh(pos.map((v, i) => (i % 3 ? v : v - 0.012)), idx.map((_, i) => idx[i - (i % 3) + 2 - (i % 3)]!));
}

const rail = (b: ModelBuilderApi, form: HullForm, h: number, inset: number, from: number, to: number, bars = 1): void => {
  const path = form.edge({ from, to, inset, count: 14 });
  railing(b, path, { height: h, bars, paint: PALETTE.steel, spacing: 1.8 });
  railing(b, mirrored(path), { height: h, bars, paint: PALETTE.steel, spacing: 1.8 });
};

/** Sloop-rigged sailing yacht, 9 to 18 m; `sails: false` = furled at the mooring. */
export function sailingYacht(b: ModelBuilderApi, o: { length?: number; side?: Paint; stripe?: Paint; sails?: boolean; cover?: Paint } = {}): void {
  const L = o.length ?? 12.4, k = L / 12.4;
  const form = hullForm({ length: L, beam: 3.9 * k, draft: 0.55 * k, freeboard: 1.05 * k, bowRise: 0.22 * k, sternRise: 0.02, entry: 0.62, bowShape: 0.8, rake: 1.2 * k, stem: 0.75, transom: 0.74, transomFoot: 0.12, run: 0.45, fullness: 2.3, flare: 0.05 });
  const rim = (z: number): number => form.sheer(z), blue = o.stripe ?? PALETTE.navy;
  hull(b, form, { side: o.side ?? PALETTE.white, bottom: '#26406b', boot: { paint: blue, height: 0.07 }, stripe: { paint: blue, height: 0.05, below: 0.16 } });
  const well = { x: 0, z: L * 0.3, w: 1.5 * k, d: 2.9 * k };
  deck(b, form, { y: rim, inset: 0, camber: 0.07, paint: 'wood-deck#b79a70', holes: [well] });
  strake(b, form, { below: 0.02, radius: 0.025, paint: PALETTE.steel });
  hullColliders(b, form, rim, 3);
  if (b.lod < 2) b.at({ y: rim(0) - 0.55 * k, z: well.z }, (m) => {
    dip(m, PALETTE.white).extrude([[-well.w / 2, -well.d / 2], [well.w / 2, -well.d / 2], [well.w / 2, well.d / 2], [-well.w / 2, well.d / 2]], 0.01, { caps: 'top' });
    const [x, z, h] = [well.w / 2, well.d / 2, 0.62 * k];
    m.quad([x, 0, -z], [x, 0, z], [x, h, z], [x, h, -z]).quad([-x, 0, z], [-x, 0, -z], [-x, h, -z], [-x, h, z]).quad([-x, 0, -z], [x, 0, -z], [x, h, -z], [-x, h, -z]).quad([x, 0, z], [-x, 0, z], [-x, h, z], [x, h, z]);
    m.mirrorX((s) => cushion(s, 0.42 * k, 0.38 * k, well.d * 0.62, { x: x - 0.21 * k, z: -well.d * 0.17, paint: 'wood-deck#b79a70' }));
    m.at({ z: well.d * 0.34, y: 0.62 }, (s) => shipsWheel(s, [0, 0.12, 0], { r: 0.4, wood: PALETTE.steel }));
    if (m.detail) dip(m, PALETTE.white).box(0.16, 0.7, 0.16, { z: well.d * 0.29 });
  });
  // Low coachroof, keel fin with its bulb, spade rudder.
  shell(b, [[-L * 0.2, 0.55 * k, 0.4 * k, rim(0), rim(0) + 0.14], [-L * 0.09, 0.95 * k, 0.78 * k, rim(0), rim(0) + 0.42 * k], [L * 0.17, 1.12 * k, 0.95 * k, rim(0), rim(0) + 0.52 * k]], { band: [0.3, 0.72], from: -L * 0.12, to: L * 0.12, collide: true });
  dip(b, '#3a3f46').at({ y: -2.1 * k }, (m) => m.extrude([[0, -0.75 * k], [0.09, -0.2], [0, 0.75 * k], [-0.09, -0.2]], 1.7 * k)).sphere(0.17 * k, { y: -2.25 * k, z: 0, segments: 10 });
  rudder(b, 'rudder', [0, 0.05, L * 0.4], { h: 1.6 * k, chord: 0.5 * k, paint: '#26406b' });
  propeller(b, 'propeller', [0, -0.75 * k, L * 0.3], { r: 0.2 });
  const zm = -L * 0.08, foot = rim(0) + 0.4 * k, top = 16.5 * k;
  b.mat('steel').tube([[0, foot, zm], [0, top, zm + 0.2]], 0.085 * k, { segments: 8 });
  const boom = foot + 0.75 * k, zb = L * 0.32;
  b.tube([[0, boom, zm + 0.1], [0, boom + 0.05, zb]], 0.06 * k, { segments: 6 });
  const bow: Vec3 = [0, rim(form.bow) + 0.05, form.bow + 0.2], stern: Vec3 = [0, rim(form.stern), form.stern - 0.05];
  if (b.lod < 2) {
    b.mat('iron-black', '#4a4f55').tube([bow, [0, top * 0.97, zm + 0.12]], o.sails === false ? 0.05 : 0.012, { segments: 5 }).tube([[0, top, zm + 0.2], stern], 0.008, { segments: 3 });
    b.mirrorX((m) => {
      const chain: Vec3 = [form.half(zm + 0.3, 1) - 0.08, rim(zm), zm + 0.35], tip: Vec3 = [0.95 * k, foot + 7.4 * k, zm + 0.12];
      m.tube([chain, tip, [0, top * 0.96, zm + 0.18]], 0.008, { segments: 3 }).mat('steel').tube([[0, foot + 7.4 * k, zm + 0.1], tip], 0.028, { segments: 5 });
    });
    rail(b, form, 0.62, 0.08, -L * 0.47, L * 0.47);
  }
  if (o.sails !== false) {
    sail(b, [[0, boom + 0.1, zm + 0.14], [0, boom + 0.15, zb - 0.15], [0, top - 0.3, zm + 0.4], [0, top - 0.3, zm + 0.25]], { belly: 0.75 * k });
    sail(b, [[0, bow[1] + 0.35, bow[2] + 0.12], [0.5, foot + 0.5, zm + 0.9], [0, top * 0.93, zm - 0.05]], { belly: 0.8 * k });
  } else dip(b, o.cover ?? 'canvas-awning#24406e').at({ y: boom + 0.06, z: (zm + zb) / 2 }, (m) => m.at({ rx: Math.PI / 2, y: 0.12, z: -(zb - zm) / 2 }, (t) => t.cylinder(0.2 * k, zb - zm, { top: 0.12 * k, segments: 8 })));
  navigationLights(b, { side: [0.18, rim(form.bow) + 0.62, form.bow + 0.4], mast: [0, top + 0.05, zm + 0.2], stern: [0, rim(L / 2) + 0.55, L / 2 - 0.1], r: 0.035 });
  b.at({ y: rim(L / 2), z: L / 2 - 0.12, x: 0.7 * k }, (m) => ensign(m, { w: 0.7, staff: 1.5 }));
  b.anchor('seat.driver', [0, rim(0) - 0.55 * k, L * 0.3 + well.d * 0.45]).anchor('sit.1', [0.55 * k, rim(0) - 0.15 * k, L * 0.27], Math.PI / 2).anchor('sit.2', [-0.55 * k, rim(0) - 0.15 * k, L * 0.27], -Math.PI / 2);
}

/** Varnished two-masted gulet, 20 to 30 m: round stern, bowsprit, deckhouse and cushions under an awning aft. */
export function gulet(b: ModelBuilderApi, o: { length?: number; side?: Paint; stripe?: Paint; awning?: Paint; name?: string } = {}): void {
  const L = o.length ?? 24, k = L / 24;
  const form = hullForm({ length: L, beam: 6.6 * k, draft: 2.2 * k, freeboard: 1.35 * k, bowRise: 1.5 * k, sternRise: 0.75 * k, sheerBow: 0.6, sheerStern: 0.5, entry: 0.48, bowShape: 0.8, rake: 5.2 * k, stem: 0.75, stern: 'cruiser', sternShape: 0.36, sternRake: 1.6 * k, run: 0.4, transomFoot: 0.25, fullness: 2.5, flare: 0.35 });
  const wood = o.side ?? 'wood-dark#9a5c30', stripe = o.stripe ?? 'wood-painted#f3eede', drop = 0.5 * k;
  const floor = (z: number): number => form.sheer(z) - drop;
  hull(b, form, { side: wood, bottom: PALETTE.antifouling, boot: { paint: 'wood-painted#f3eede', height: 0.12 }, stripe: { paint: stripe, height: 0.14, below: 0.32 } });
  strake(b, form, { below: 0.12, radius: 0.07 });
  bulwark(b, form, { deck: floor, paint: stripe, cap: PALETTE.varnish, capWidth: 0.22 });
  deck(b, form, { y: floor, inset: 0.05, paint: 'wood-deck#b38d5e' });
  hullColliders(b, form, floor, 5);
  propeller(b, 'propeller', [0, -1.2 * k, L * 0.42], { r: 0.45 * k });
  rudder(b, 'rudder', [0, 0.1, L * 0.44], { h: 1.7 * k, chord: 0.9 * k });
  b.at({ y: floor(0.05 * L) - 0.02, z: L * 0.06 }, (m) => {
    house(m, { plan: housePlan(3.7 * k, 6.4 * k, { front: 0.6, facets: 5 }), h: 1.9, paint: wood, frame: stripe, interior: 'wood-dark#a56c3e', glass: 'glass', collide: true, windows: { w: 0.75, h: 0.6, sill: 0.95, gap: 0.3 }, doors: [{ x: 0, z: 3.2 * k, w: 0.9, h: 1.8 }], roof: { overhang: 0.22, thickness: 0.1, paint: stripe, edge: PALETTE.varnish } });
    shipsWheel(m, [0, 1.05, -2.35 * k], { r: 0.42 });
    m.anchor('seat.driver', [0, 0.02, -1.9 * k]).light([0, 1.6, 0], { color: '#ffcf94', intensity: 18, range: 6 });
  });
  const za = L * 0.36, y = floor(za);
  b.at({ y, z: za - 0.2 }, (m) => {
    awning(m, { w: 4.6 * k, d: 5 * k, h: 2.15, paint: o.awning ?? 'canvas-awning#f0ead9', pole: PALETTE.varnish, poles: 3 });
    // Sofa around the round stern and a table for the whole party.
    const room = (z: number): number => form.half(za - 0.2 + z, y) - 0.12;
    cushion(m, 2 * room(2.35 * k), 0.42, 0.8 * k, { z: 1.95 * k, paint: 'fabric#e9e2cf' });
    m.mirrorX((s) => cushion(s, 0.75 * k, 0.42, 2.8 * k, { x: room(1.5 * k) - 0.38 * k, z: 0.1 * k, paint: 'fabric#e9e2cf' }));
    dip(m, PALETTE.varnish).box(1.3 * k, 0.05, 2.6 * k, { y: 0.72, z: 0.1 * k, bevel: 0.02 }).box(0.2, 0.72, 1.6 * k, { z: 0.1 * k }).collideBox(1.3 * k, 0.77, 2.6 * k, { z: 0.1 * k });
    if (m.detail) for (let i = 0; i < 5; i++) cushion(m, 0.42, 0.36, 0.14, { x: (i - 2) * 0.55 * k, y: 0.42, z: 2.24 * k, paint: i % 2 ? 'fabric#2a5f86' : 'fabric#d0a64b' });
    m.light([0, 1.9, 0], { color: '#ffd9a0', intensity: 28, range: 8 });
  });
  for (const [i, x] of [-1, 0, 1].entries()) b.anchor(`sit.${i + 1}`, [x * 0.8 * k, y + 0.42, za + 1.7 * k]);
  if (b.lod < 2) for (const x of [-1.1, 0, 1.1]) cushion(b, 0.95 * k, 0.16, 1.9 * k, { x: x * k, y: floor(-L * 0.17) + 0.02, z: -L * 0.18, paint: 'fabric#e9e2cf' });
  // Two masts, gaff booms with stowed sails, bowsprit and shrouds.
  for (const [z, h] of [[-L * 0.12, 15 * k], [L * 0.215, 12.5 * k]] as const) {
    const f = floor(z);
    dip(b, PALETTE.varnish).cylinder(0.15 * k, h, { top: 0.07 * k, y: f, z, segments: 10 });
    const end = Math.min(z + 6.2 * k, L * 0.48);
    b.tube([[0, f + 2.7 * k, z + 0.1], [0, f + 2.8 * k, end]], 0.075 * k, { segments: 6 });
    dip(b, 'canvas-awning#efe8d6').at({ y: f + 2.98 * k, z: z + 0.25, rx: Math.PI / 2 }, (m) => m.cylinder(0.2 * k, end - z - 0.5, { top: 0.13 * k, segments: 8 }));
    if (b.lod === 2) continue;
    b.mirrorX((m) => {
      const x = form.half(z, form.sheer(z)) - 0.05;
      m.mat('iron-black', '#3a3d42');
      for (const d of [-0.1, 0.45, 1]) m.tube([[x, form.sheer(z), z + d], [0.06, f + h * 0.85, z]], 0.011, { segments: 3 });
      if (m.detail) for (let i = 1; i < 9; i++) { const t = i / 12; m.tube([[lerp(x, 0.06, t), lerp(form.sheer(z), f + h * 0.85, t), z + lerp(-0.1, 0, t)], [lerp(x, 0.06, t), lerp(form.sheer(z), f + h * 0.85, t), z + lerp(1, 0, t)]], 0.009, { segments: 3 }); }
    });
  }
  const tip: Vec3 = [0, form.sheer(form.bow) + 0.75 * k, form.bow - 3 * k];
  dip(b, PALETTE.varnish).tube([[0, form.sheer(form.bow) - 0.05, form.bow + 1.6 * k], tip], 0.12 * k, { segments: 7 });
  if (b.lod < 2) {
    b.mat('iron-black', '#3a3d42').tube([tip, [0, floor(0) + 14 * k, -L * 0.12]], 0.012, { segments: 3 }).tube([tip, [0, 0.4, form.bow + 0.7 * k]], 0.012, { segments: 3 });
    dip(b, 'canvas-awning#efe8d6').tube([0.06, 0.8].map((t): Vec3 => [0, lerp(tip[1], floor(0) + 14 * k, t), lerp(tip[2], -L * 0.12, t)]), 0.085, { segments: 6 });
    rail(b, form, 0.5, 0.08, -L * 0.48, L * 0.47);
    for (const s of [1, -1]) b.at({ x: s * (form.half(-L * 0.02, 0.9) + 0.02), y: 0.62 * k, z: L * 0.06, ry: (-s * Math.PI) / 2 }, (m) => portholes(m, 6, 1.5 * k));
    b.at({ x: 1.75 * k, y: floor(0) + 1.1, z: L * 0.02, ry: -Math.PI / 2 }, (m) => lifeRing(m, { r: 0.32 }));
  }
  navigationLights(b, { side: [1.9 * k, floor(0) + 1.8, -L * 0.05], mast: [0, floor(0) + 14.9 * k, -L * 0.12], stern: [0, form.sheer(form.stern) + 0.1, form.stern - 0.1], r: 0.05 });
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.15 }, (m) => ensign(m, { w: 1.5, staff: 2.4 }));
  const name = o.name ?? 'MAVİ RÜYA';
  for (const s of [1, -1]) { const z = -L * 0.3, h = form.sheer(z) - 0.85, x = form.half(z, h), t = Math.atan2(form.half(z + 0.5, h) - form.half(z - 0.5, h), 1); b.sign(name, name.length * 0.2, 0.26, { x: s * (x + 0.05), y: h, z, ry: s * (-Math.PI / 2 + t), background: '#8f5730', color: '#f3d58a', font: 'serif', glow: 0 }); }
}

/** Royal caique of the sultans: 30 m long, 2.4 m wide, white and gold, 13 pairs of oars and a crimson kiosk aft. */
export function royalCaique(b: ModelBuilderApi, o: { length?: number; pairs?: number; canopy?: Paint } = {}): void {
  const L = o.length ?? 30, pairs = o.pairs ?? 13;
  const form = hullForm({ length: L, beam: 2.4, draft: 0.45, freeboard: 0.62, bowRise: 0.95, sternRise: 1.25, sheerBow: 0.32, sheerStern: 0.26, entry: 0.45, bowShape: 0.85, rake: 3.8, stem: 0.8, stern: 'canoe', sternShape: 0.8, sternRake: 2.4, run: 0.36, fullness: 2.2, flare: 0.1 });
  const floor = -0.05, gold = 'gold';
  hull(b, form, { side: 'wood-painted#f5f1e6', bottom: 'wood-painted#f5f1e6', boot: { paint: 'wood-painted#2f6b4f', height: 0.08 }, stripe: { paint: gold, height: 0.12, below: 0.06 } });
  bulwark(b, form, { deck: 0.1, paint: 'wood-painted#d9c08a', cap: gold, capWidth: 0.12, thickness: 0.04 });
  deck(b, form, { y: 0.1, inset: 0.04, paint: 'wood-deck#a88256' });
  strake(b, form, { below: 0.24, radius: 0.03, paint: gold });
  hullColliders(b, form, 0.1, 4);
  // Gilded eagle of the prow and the curl of the stern post.
  b.at({ y: form.sheer(form.bow), z: form.bow + 0.2 }, (m) => {
    m.mat('gold').tube([[0, -0.3, 0.1], [0, 0.35, -0.35], [0, 0.85, -0.42], [0, 1.02, -0.2]], 0.07, { segments: 7 });
    if (m.lod < 2) m.sphere(0.12, { y: 0.98, z: -0.24, segments: 8 }).at({ y: 1.06, z: -0.33, rx: -1.7 }, (t) => t.cone(0.05, 0.2, { segments: 6 })).mirrorX((s) => s.polygon([[0.03, 0.4, -0.3], [0.55, 0.9, 0.1], [0.4, 0.55, 0.3], [0.03, 0.15, 0.1]]).polygon([[0.03, 0.15, 0.1], [0.4, 0.55, 0.3], [0.55, 0.9, 0.1], [0.03, 0.4, -0.3]]));
  });
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.2 }, (m) => m.mat('gold').tube([[0, -0.4, -0.2], [0, 0.4, 0.3], [0, 1.1, 0.35], [0, 1.4, 0.05], [0, 1.2, -0.12]], 0.06, { segments: 7 }));
  const z0 = -L * 0.32, step = (L * 0.5) / pairs;
  const benches = Array.from({ length: pairs }, (_, i) => z0 + i * step);
  if (b.lod < 2) {
    for (const z of benches) dip(b, 'wood-painted#f5f1e6').box(2 * form.half(z, 0.5) - 0.12, 0.05, 0.22, { y: 0.36, z });
    b.instances(benches.flatMap((z) => [1, -1].map((s) => ({ x: s * (form.half(z, 0.6) - 0.62), y: form.sheer(z) + 0.02, z: z - 0.42, ry: s * 1.42 }))), (m) => m.at({ rx: 0.13, y: 0.16 }, (t) => oar(t, { length: 4.6, paint: 'wood-painted#f5f1e6', blade: gold })));
    benches.forEach((z, i) => b.anchor(`npc.rower.${i * 2 + 1}`, [0.32, 0.4, z], Math.PI).anchor(`npc.rower.${i * 2 + 2}`, [-0.32, 0.4, z], Math.PI));
  }
  // Kiosk: four gilded columns, crimson curtains, domed canopy with a finial.
  b.at({ y: 0.1, z: L * 0.27 }, (m) => {
    const [x, z] = [0.86, 1.15], red = o.canopy ?? 'fabric#8e1626';
    dip(m, 'carpet').box(1.75, 0.3, 2.5);
    cushion(m, 1.5, 0.34, 0.7, { y: 0.3, z: 0.7, paint: red });
    m.at({ y: 0.55, z: 1.02, rx: 0.12 }, (t) => cushion(t, 1.5, 0.6, 0.12, { paint: red }));
    m.mirrorX((s) => { for (const c of [-z, z]) s.mat('gold').cylinder(0.045, 1.95, { x, y: 0.1, z: c, segments: 8 }); });
    const arch: Vec2[] = [[-x - 0.2, -z - 0.22], [x + 0.2, -z - 0.22], [x + 0.2, z + 0.22], [-x - 0.2, z + 0.22]];
    m.mat('gold').extrude(arch, 0.14, { y: 2.02 });
    dip(m, red).extrude(arch.map(([p, q]) => [p * 0.96, q * 0.96] as Vec2), 0.42, { y: 2.16, taper: 0.55 }).extrude(arch.map(([p, q]) => [p * 0.53, q * 0.53] as Vec2), 0.3, { y: 2.58, taper: 0.1 });
    m.mat('gold').sphere(0.08, { y: 2.86, segments: 8 }).cone(0.03, 0.4, { y: 2.98, segments: 6 });
    if (!m.detail) return;
    // Fringe and tied curtains.
    for (let i = 0; i < 12; i++) m.mirrorX((s) => s.box(0.012, 0.12, 0.1, { x: x + 0.2, y: 1.91, z: -z - 0.1 + i * 0.21 }));
    dip(m, red).mirrorX((s) => { for (const c of [-z + 0.08, z - 0.08]) s.lathe([[0.05, 0.4], [0.12, 0.7], [0.05, 1.05], [0.14, 1.9]], { x, z: c, segments: 7, caps: false }); });
    m.light([0, 1.8, 0], { color: '#ffc27a', intensity: 14, range: 5 });
  });
  b.at({ y: floor + 0.1, z: L * 0.41 }, (m) => ensign(m, { w: 1, staff: 3 }));
  rudder(b, 'rudder', [0, 0.5, form.stern - 0.9], { h: 0.95, chord: 0.5, paint: 'wood-painted#f5f1e6' });
  b.anchor('seat.driver', [0, 0.5, L * 0.38]).anchor('sit.1', [0, 0.72, L * 0.27 + 0.65]);
}
