import type { ModelBuilderApi } from '@contracts';
import { deckLamp, house, housePlan, shipsWheel } from './cabins.ts';
import { fishCrate, netPile, oar, outboard, propeller, rudder, winch } from './drives.ts';
import { awning, companionway, deckBench, ensign, lifeRing, railing, tyreFender } from './fittings.ts';
import { hullForm } from './hull.ts';
import { mirrored } from './layout.ts';
import { mast, navigationLights, navLight, searchlight } from './masts.ts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { bulwark, deck, hull, hullColliders, strake } from './skin.ts';

/** Wooden rowing boat, 4.6 m, with thwarts, ribs and a pair of oars; `motor` hangs a small outboard on it. */
export function sandal(b: ModelBuilderApi, o: { length?: number; side?: Paint; stripe?: Paint; inside?: Paint; motor?: boolean; oars?: boolean } = {}): void {
  const L = o.length ?? 4.6;
  const form = hullForm({ length: L, beam: L * 0.35, draft: 0.24, freeboard: 0.42, bowRise: 0.3, sternRise: 0.1, entry: 0.55, run: 0.45, rake: 0.75, stem: 0.55, transom: 0.66, transomFoot: -0.02, fullness: 2.1, flare: 0.1 });
  const inside = o.inside ?? 'wood-painted#c9b48c', floor = 0.05;
  hull(b, form, { side: o.side ?? 'wood-painted#f0ece0', bottom: 'wood-painted#8a2f25', stripe: { paint: o.stripe ?? 'wood-painted#2f6fae', height: 0.1, below: 0 } });
  bulwark(b, form, { deck: floor, paint: inside, cap: o.stripe ?? 'wood-painted#2f6fae', thickness: 0.035, capWidth: 0.1 });
  deck(b, form, { y: floor, inset: 0.035, paint: 'wood-weathered#a08a68' });
  strake(b, form, { below: 0.05, radius: 0.028 });
  hullColliders(b, form, floor + 0.02, 2);
  if (b.lod === 2) return;
  dip(b, PALETTE.varnish);
  const w = (z: number, y: number): number => 2 * form.half(z, y) - 0.07;
  for (const z of [-L * 0.24, 0, L * 0.27]) b.box(w(z, 0.2), 0.035, 0.24, { y: 0.17, z, bevel: 0.01 });
  b.box(w(L * 0.44, 0.2), 0.035, L * 0.1, { y: 0.17, z: L * 0.44 }).box(0.06, form.sheer(form.bow) + 0.08, 0.07, { y: 0.02, z: form.bow + 0.03 });
  b.anchor('sit.1', [0, 0.2, 0], Math.PI).anchor('sit.2', [0, 0.2, L * 0.27]).anchor('sit.3', [0, 0.2, -L * 0.24], Math.PI);
  if (b.detail) {
    dip(b, 'wood-dark#9a7a52');
    for (let i = 0; i < 9; i++) {
      const z = -L * 0.36 + i * L * 0.095;
      b.mirrorX((m) => m.tube([0.98, 0.7, 0.45, 0.2, 0].map((t) => { const y = floor + 0.01 + (form.sheer(z) - floor) * t; return [Math.max(0, form.half(z, y) - 0.045), y, z] as const; }), 0.016, { segments: 4 }));
    }
    b.mirrorX((m) => m.mat('iron-black').tube([[form.half(0.35, 0.5) - 0.02, form.sheer(0.35) + 0.04, 0.35], [form.half(0.35, 0.5) - 0.02, form.sheer(0.35) + 0.14, 0.35]], 0.014, { segments: 5 }));
    b.mat('fabric', '#b9a57c').at(0.12, floor, -L * 0.36, (m) => { for (let i = 0; i < 3; i++) m.torus(0.13 - i * 0.02, 0.018, { y: i * 0.03, segments: 12 }); });
    dip(b, 'plastic#2b6cb0').lathe([[0.09, 0], [0.13, 0.22], [0.12, 0.22], [0.085, 0.02], [0, 0.02]], { x: -0.3, y: floor, z: L * 0.36, segments: 10 });
  }
  if (o.oars !== false) b.mirrorX((m) => m.at({ x: 0.3, y: 0.2, z: -L * 0.33, ry: 0.06 }, (k) => oar(k, { length: 2.5 })));
  if (o.motor) outboard(b, 'motor', [0, form.sheer(form.stern) - 0.02, form.stern + 0.03], { size: 0.62, paint: '#2c4a63' });
  else rudder(b, 'rudder', [0, 0.35, form.stern + 0.05], { h: 0.62, chord: 0.36, paint: 'wood-painted#8a2f25', tiller: 0.7 });
}

/** Wooden Bosphorus fishing boat with a high bow, a wheelhouse aft, nets, a winch and tyres; 8 to 14 m. */
export function fishingBoat(b: ModelBuilderApi, o: { length?: number; side?: Paint; stripe?: Paint; bottom?: Paint; house?: Paint; name?: string } = {}): void {
  const L = o.length ?? 8.4, k = L / 8.4;
  const form = hullForm({ length: L, beam: 2.9 * k, draft: 0.75 * k, freeboard: 0.72 * k, bowRise: 0.85 * k, sternRise: 0.3 * k, sheerBow: 0.6, entry: 0.5, bowShape: 0.8, run: 0.42, rake: 1.5 * k, stem: 0.5, stern: 'cruiser', sternShape: 0.5, sternRake: 0.7 * k, transomFoot: -0.05, fullness: 2.4, flare: 0.3 });
  const side = o.side ?? 'wood-painted#f2eee2', stripe = o.stripe ?? 'wood-painted#1f6aa5', cabin = o.house ?? 'wood-painted#f2eee2';
  const drop = 0.36 * k, floor = (z: number): number => form.sheer(z) - drop;
  hull(b, form, { side, bottom: o.bottom ?? 'wood-painted#9b2d22', boot: { paint: o.bottom ?? 'wood-painted#9b2d22', height: 0.1 * k }, stripe: { paint: stripe, height: 0.15 * k, below: 0.1 * k } });
  strake(b, form, { below: 0.05, radius: 0.045 * k, paint: PALETTE.varnish });
  strake(b, form, { below: 0.29 * k, radius: 0.03 * k, paint: PALETTE.varnish });
  bulwark(b, form, { deck: floor, paint: stripe, thickness: 0.05, capWidth: 0.15 * k });
  deck(b, form, { y: floor, inset: 0.05, paint: 'wood-deck#a08763' });
  hullColliders(b, form, floor, 4);
  propeller(b, 'propeller', [0, -0.42 * k, L * 0.42], { r: 0.26 * k });
  rudder(b, 'rudder', [0, -0.08, L * 0.43], { h: 0.72 * k, chord: 0.42 * k });
  // Stem post rises above the planking.
  dip(b, PALETTE.varnish).at({ y: form.sheer(form.bow) - 0.3, z: form.bow + 0.06, rx: -0.12 }, (m) => m.box(0.11, 0.62, 0.13, { bevel: 0.02 }));
  const zc = L * 0.19, y = floor(zc) - 0.02, [w, d] = [1.55 * k, 1.9 * k];
  b.at({ y, z: zc }, (m) => {
    house(m, {
      plan: housePlan(w, d, { front: 0.16, facets: 3 }), h: 1.98, paint: cabin, interior: 'wood-dark#a5764c', frame: stripe, glass: 'glass', collide: true,
      windows: { w: 0.5, h: 0.52, sill: 1.12, gap: 0.12 }, doors: [{ x: 0, z: d / 2, w: 0.72, h: 1.8 }], roof: { overhang: 0.14, thickness: 0.07, paint: cabin, edge: stripe }, skirt: { h: 0.16, paint: stripe },
    });
    if (m.lod === 2) return;
    shipsWheel(m, [0, 1.05, -d / 2 + 0.36], { r: 0.26 });
    dip(m, PALETTE.varnish).box(w - 0.3, 0.9, 0.28, { z: -d / 2 + 0.24 });
    m.anchor('seat.driver', [0, 0.02, -0.1]);
    m.at({ y: 2.05, z: -d / 2 + 0.2 }, (s) => searchlight(s, { r: 0.11 }));
    m.at({ x: w / 2 + 0.01, y: 0.7, z: 0.35, ry: -Math.PI / 2 }, (s) => lifeRing(s, { r: 0.28 }));
    m.light([0, 1.7, 0.3], { color: '#ffc98a', intensity: 10, range: 5 });
    if (m.detail) m.mat('iron-black').cylinder(0.05, 0.75, { x: w * 0.3, y: 2.04, z: d * 0.32, segments: 8 });
  });
  const front = -L * 0.12;
  b.at({ y: floor(front) - 0.04, z: front }, (m) => {
    mast(m, { h: 3.6 * k, r: 0.055, yard: 0.5, radar: false, lamps: 2, paint: PALETTE.varnish, stays: [[0, 0.6, -L * 0.34], [w * 0.75, 0.3, 0.6], [-w * 0.75, 0.3, 0.6]] });
    if (m.detail) m.mat('wood-light').tube([[0, 0.9, 0.08], [0, 2.2 * k, 1.5 * k]], 0.035, { segments: 6 }).mat('iron-black').tube([[0, 3.2 * k, 0.1], [0, 2.2 * k, 1.5 * k]], 0.008, { segments: 3 });
  });
  // Working lamps on a wire, as they shine over the whole Bosphorus on bonito nights.
  const [a, c] = [[0, floor(front) + 3.05 * k, front + 0.12], [0, y + 2.1, zc - d / 2]] as const;
  if (b.lod < 2) b.mat('iron-black').cable(a, c, 0.16, 0.008, 8);
  if (b.lod < 2) for (let i = 1; i < 6; i++) b.mat('lamp').sphere(0.055, { y: a[1] + ((c[1] - a[1]) * i) / 6 - 0.64 * (i / 6) * (1 - i / 6) - 0.11, z: a[2] + ((c[2] - a[2]) * i) / 6, segments: 6 });
  b.light([0, floor(0) + 2.4 * k, front + 0.9], { color: '#ffe3b0', intensity: 35, range: 11 });
  b.at({ y: floor(-L * 0.02), z: L * 0.0 }, (m) => netPile(m, { w: 1.5 * k, d: 1.1 * k, h: 0.5 * k }));
  b.at({ y: floor(-L * 0.24) , z: -L * 0.25 }, (m) => winch(m, { size: 0.62 * k, paint: '#3d6f8f' }));
  b.at({ y: floor(L * 0.37), z: L * 0.36, x: 0.4 * k }, (m) => fishCrate(m)).at({ y: floor(L * 0.37), z: L * 0.37, x: -0.35 * k, ry: 0.2 }, (m) => fishCrate(m, { paint: 'plastic#d8d4c8' }));
  const hung = [-L * 0.26, -L * 0.02, L * 0.24].flatMap((z) => [1, -1].map((s) => ({ x: s * (form.half(z, form.sheer(z) - 0.42 * k) + 0.03), y: form.sheer(z) - 0.42 * k, z, ry: (-s * Math.PI) / 2 })));
  b.instances(hung, (m) => tyreFender(m, { r: 0.26 * k, rope: 0.12 * k }));
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.12 }, (m) => ensign(m, { w: 0.62, staff: 1.2 }));
  navLight(b, [w / 2 + 0.05, y + 1.75, zc - d / 2 + 0.25], 'green', { r: 0.045, real: 3 });
  navLight(b, [-w / 2 - 0.05, y + 1.75, zc - d / 2 + 0.25], 'red', { r: 0.045, real: 3 });
  const name = o.name ?? 'REİS-1';
  const nz = -L * 0.34, nx = form.half(nz, form.sheer(nz) - 0.42 * k), turn = Math.atan2(form.half(nz + 0.3, form.sheer(nz) - 0.42 * k) - form.half(nz - 0.3, form.sheer(nz) - 0.42 * k), 0.6);
  for (const s of [1, -1]) b.sign(name, name.length * 0.15 * k, 0.21 * k, { x: s * (nx + 0.035), y: form.sheer(nz) - 0.52 * k, z: nz, ry: s * (-Math.PI / 2 + turn), background: '#f2eee2', color: '#1f4d7a', font: 'serif', glow: 0 });
}

/** Two-deck passenger motorboat of the short crossings, about 24 m: glazed saloon below, benches under an awning above. */
export function passengerBoat(b: ModelBuilderApi, o: { length?: number; side?: Paint; accent?: Paint; name?: string; awning?: Paint } = {}): void {
  const L = o.length ?? 24, B = L * 0.26, white = o.side ?? PALETTE.white, accent = o.accent ?? '#1f5f8b';
  const form = hullForm({ length: L, beam: B, draft: 1.4, freeboard: 1.15, bowRise: 1, sternRise: 0.2, sheerBow: 0.4, entry: 0.38, bowShape: 0.8, run: 0.25, rake: 2.6, stem: 0.5, stern: 'cruiser', sternShape: 0.4, sternRake: 1, transomFoot: 0, fullness: 3.6, flare: 0.35 });
  const [main, upper] = [0.8, 3.15];
  hull(b, form, { side: white, bottom: PALETTE.antifouling, boot: { paint: accent, height: 0.22 }, stripe: { paint: accent, height: 0.12, below: 0.14 } });
  strake(b, form, { below: 0.06, radius: 0.08, paint: PALETTE.varnish });
  deck(b, form, { y: main, paint: 'wood-deck' });
  bulwark(b, form, { deck: main, paint: white });
  hullColliders(b, form, main, 4);
  propeller(b, 'propeller', [0, -0.8, L * 0.44], { r: 0.45 });
  rudder(b, 'rudder', [0, 0, L * 0.462], { h: 1.2 });
  const plan = housePlan(B - 1.2, L * 0.6, { front: 0.7, back: 0.2 });
  b.at({ y: main, z: L * 0.03 }, (m) => house(m, { plan, h: upper - main - 0.12, paint: white, interior: '#efe8d8', frame: accent, glass: 'glass', collide: true, roof: false, windows: { w: 1.3, h: 0.95, sill: 0.85, gap: 0.2 }, doors: [{ x: 0, z: -L * 0.3, w: 1.1 }, { x: 0, z: L * 0.3, w: 1.1 }] }));
  const z0 = -L * 0.31, z1 = L * 0.42;
  const half = (z: number): number => Math.min(form.half(z, 1.4) - 0.05, B / 2 - 0.1) * (z < z0 + 1.5 ? 0.72 + 0.28 * Math.sqrt(Math.max(0, (z - z0) / 1.5)) : 1);
  const well = { x: -B / 2 + 1.25, z: L * 0.355, w: 1, d: 2.3 };
  deck(b, form, { y: upper, from: z0, to: z1, half, thickness: 0.12, paint: '#7d8f8a', edge: accent, collide: true, holes: [well] });
  b.at({ x: well.x, y: main, z: L * 0.355 + 1.4, ry: Math.PI }, (m) => companionway(m, { w: 0.8, h: upper - main, run: 0.23 }));
  const rim = form.stations(8, z0 + 0.1, z1 - 0.05).map((z) => [half(z) - 0.08, upper, z] as const);
  railing(b, [...rim, ...mirrored(rim).reverse(), rim[0]!], { collide: true, bars: 2, hand: PALETTE.varnish });
  b.at({ y: upper, z: -L * 0.2 }, (m) => {
    house(m, { plan: housePlan(2.4, 2.2, { front: 0.4, facets: 5 }), h: 2.1, paint: white, interior: 'wood-dark#9a6a42', frame: accent, glass: 'glass', collide: true, windows: { w: 0.62, h: 0.75, sill: 1, gap: 0.12 }, doors: [{ x: 0, z: 1.1, w: 0.8, h: 1.9 }], roof: { overhang: 0.25, paint: white, edge: accent } });
    shipsWheel(m, [0, 1, -0.55], { r: 0.34 });
    m.anchor('seat.driver', [0, 0, 0]);
    m.at({ y: 2.2, z: 0.4 }, (t) => mast(t, { h: 2.8, r: 0.05, lamps: 1, radar: true }));
  });
  b.at({ y: upper, z: L * 0.13 }, (m) => awning(m, { w: B - 1, d: L * 0.4, h: 2.2, paint: o.awning ?? 'canvas-awning#f2ecdc', pole: PALETTE.white, poles: 5 }));
  const places = [];
  for (let z = -L * 0.06; z < L * 0.26; z += 1.85) for (const s of [1, -1]) places.push({ x: s * (B / 4 - 0.1), y: upper, z }, { x: s * (B / 4 - 0.1), y: main, z });
  b.instances(places, (m) => deckBench(m, { double: true, w: 1.6 }));
  places.forEach((p, i) => b.anchor(`sit.${i * 2 + 1}`, [p.x, p.y + 0.42, p.z - 0.3]).anchor(`sit.${i * 2 + 2}`, [p.x, p.y + 0.42, p.z + 0.3], Math.PI));
  b.instances([-5, 0, 5].flatMap((z) => [-1.4, 1.4].map((x) => ({ x, y: upper - 0.12, z }))), (m) => deckLamp(m, { d: 0.8 }));
  b.instances([-0.28, -0.1, 0.1, 0.3].flatMap((t) => [1, -1].map((s) => ({ x: s * (form.half(t * L, 0.6) + 0.06), y: 0.6, z: t * L, ry: (-s * Math.PI) / 2 }))), (m) => tyreFender(m, { r: 0.34, rope: 0.3 }));
  b.instances([-0.12, 0.12].flatMap((t) => [1, -1].map((s) => ({ x: s * (half(t * L) - 0.02), y: upper + 0.55, z: t * L, ry: (-s * Math.PI) / 2 }))), (m) => lifeRing(m, { r: 0.32 }));
  b.light([0, upper - 0.5, 0], { intensity: 45, range: 10 }).light([0, upper + 1.8, L * 0.13], { intensity: 40, range: 10 });
  navigationLights(b, { side: [half(-L * 0.22), upper + 1.2, -L * 0.22], mast: [0, upper + 2.35, -L * 0.24], stern: [0, upper + 0.2, z1 + 0.02], r: 0.07 });
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.2 }, (m) => ensign(m, { w: 1.2, staff: 2 }));
  if (o.name) for (const s of [1, -1]) b.sign(o.name, o.name.length * 0.22, 0.28, { x: s * (B / 2 - 0.58), y: main + 1.9, z: -L * 0.08, ry: (-s * Math.PI) / 2, background: '#f1efe8', color: '#1f4d7a', font: 'serif', glow: 0 });
}
