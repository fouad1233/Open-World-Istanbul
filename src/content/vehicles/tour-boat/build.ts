import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  anchor, awning, bollards, bulwark, companionway, deck, deckBench, deckLamp, dip, ensign, house, housePlan, hull, hullColliders, hullForm,
  lifeRaft, lifeRing, mast, navigationLights, PALETTE, propeller, railing, searchlight, shipsWheel, strake, tyreFender,
} from '@kit/boat/index.ts';

const L = 29, B = 7.6;
const WHITE = 'metal-painted#f3f1ea', RED = 'metal-painted#b4262c', NAVY = 'metal-painted#1d3150';
const form = hullForm({ length: L, beam: B, draft: 1.5, freeboard: 1.3, bowRise: 1.15, sternRise: 0.2, sheerBow: 0.42, entry: 0.4, bowShape: 0.8, run: 0.25, rake: 3, stem: 0.55, stern: 'cruiser', sternShape: 0.4, sternRake: 1.2, transomFoot: 0, fullness: 3.6, flare: 0.35 });
export const MAIN = 0.9, UPPER = 3.4;
export const HELM: Vec3 = [0, UPPER, -6.4];
/** Ends of the upper deck. */
const Z0 = -9.6, Z1 = 13.4;
const half = (z: number): number => Math.min(form.half(z, 1.5) - 0.05, B / 2 - 0.12) * (z < Z0 + 2 ? 0.7 + 0.3 * Math.sqrt(Math.max(0, (z - Z0) / 2)) : 1);

/** Two-deck sightseeing boat: glazed saloon with tables below, benches under the open sky above, awning aft. */
export function draw(b: ModelBuilderApi): void {
  hull(b, form, { side: WHITE, bottom: PALETTE.antifouling, boot: { paint: NAVY, height: 0.28 }, stripe: { paint: RED, height: 0.2, below: 0.16 } });
  strake(b, form, { below: 0.07, radius: 0.09, paint: PALETTE.varnish });
  deck(b, form, { y: MAIN, paint: 'wood-deck' });
  bulwark(b, form, { deck: MAIN, paint: WHITE });
  hullColliders(b, form, MAIN, 4);
  saloon(b);
  upperDeck(b);
  bridge(b);
  if (b.lod === 2) return;
  propeller(b, null, [0, -0.9, L * 0.44], { r: 0.55 });
  furniture(b);
  dressing(b);
}

function saloon(b: ModelBuilderApi): void {
  b.at({ y: MAIN, z: 0.6 }, (m) => house(m, {
    plan: housePlan(B - 1.4, 18.4, { front: 1.1, back: 0.2 }), h: UPPER - MAIN - 0.12, paint: WHITE, interior: m.lod ? undefined : '#efe6d0', frame: NAVY, glass: m.lod ? 'window' : 'glass', collide: true, roof: false,
    windows: { w: 1.65, h: 1.28, sill: 0.72, gap: 0.16 }, doors: [{ x: 0, z: -9.2, w: 1.1 }, { x: 0, z: 9.2, w: 1.4 }],
  }));
}

function upperDeck(b: ModelBuilderApi): void {
  const well = { x: -B / 2 + 1.35, z: 11.4, w: 1.05, d: 2.6 };
  deck(b, form, { y: UPPER, from: Z0, to: Z1, half, thickness: 0.14, paint: '#6f8a86', edge: RED, collide: true, holes: [well] });
  b.at({ x: well.x, y: MAIN, z: 12.9, ry: Math.PI }, (m) => companionway(m, { w: 0.85, h: UPPER - MAIN, run: 0.23 }));
  const rim: Vec3[] = form.stations(10, Z0 + 0.08, Z1 - 0.05).map((z) => [half(z) - 0.07, UPPER, z]);
  const loop = [...rim, ...rim.map(([x, y, z]): Vec3 => [-x, y, z]).reverse(), rim[0]!];
  railing(b, loop, { collide: true, bars: b.detail ? 3 : 1, hand: PALETTE.varnish, paint: PALETTE.white, spacing: b.detail ? 1.6 : 4 });
}

function bridge(b: ModelBuilderApi): void {
  b.at({ y: UPPER, z: HELM[2] }, (m) => {
    house(m, { plan: housePlan(3, 2.5, { front: 0.7, facets: 5 }), h: 2.15, paint: WHITE, interior: m.lod ? undefined : 'wood-dark#9a6a42', frame: NAVY, glass: m.lod ? 'window' : 'glass', collide: true, windows: { w: 0.7, h: 0.85, sill: 1, gap: 0.1 }, doors: [{ x: 0, z: 1.25, w: 0.8, h: 1.9 }], roof: { overhang: 0.3, thickness: 0.1, paint: WHITE, edge: RED } });
    if (m.lod === 2) return;
    shipsWheel(m, [0, 1.02, -0.7], { r: 0.36 });
    m.anchor('seat.driver', [0, 0.45, 0]);
    m.at({ y: 2.25, z: 0.3 }, (t) => mast(t, { h: 3, r: 0.06, lamps: 2, radar: true, yard: 1.3 }));
    m.at({ y: 2.25, z: -0.9 }, (t) => searchlight(t, { r: 0.15 }));
  });
}

function furniture(b: ModelBuilderApi): void {
  const upper = [-2.9, -1.3, 0.3, 1.9, 3.5, 5.1, 6.7, 8.3].flatMap((z) => [-1.9, 1.9].map((x) => ({ x, y: UPPER, z })));
  if (b.detail) for (const p of upper) b.at(p, (m) => deckBench(m, { w: 2, wood: 'wood-light#c08a52' }));
  else for (const p of upper) dip(b, 'wood-light#c08a52').box(2, 0.45, 0.45, { ...p, skip: 'b' });
  upper.forEach((p, i) => b.anchor(`sit.${i + 1}`, [p.x, p.y + 0.42, p.z]));
  b.at({ y: UPPER, z: 8 }, (m) => awning(m, { w: B - 0.9, d: 8.6, h: 2.3, paint: 'canvas-awning#c8363a', pole: PALETTE.white, poles: 4, rise: 0.28 }));
  // Saloon: benches face to face over small tables with their tea glasses.
  const zs = [-6, -3.2, -0.4, 2.4, 5.2, 8];
  if (b.detail) for (const p of zs.flatMap((z) => [-2.05, 2.05].flatMap((x) => [{ x, y: MAIN, z: z - 0.68, ry: Math.PI }, { x, y: MAIN, z: z + 0.68, ry: 0 }]))) b.at(p, (m) => deckBench(m, { w: 1.6, wood: PALETTE.varnish }));
  if (b.detail) for (const p of zs.flatMap((z) => [-2.05, 2.05].map((x) => ({ x, y: MAIN, z })))) b.at(p, (m) => {
    m.mat('white', '#f2efe6').box(1.1, 0.04, 0.55, { y: 0.74 }).mat('steel').cylinder(0.04, 0.74, { segments: 6 });
    for (const x of [-0.3, 0.05, 0.34]) m.mat('white', '#8c2b18').cylinder(0.026, 0.085, { x, y: 0.78, z: x * 0.4, top: 0.031, segments: 6 });
  });
  for (let z = -7; z < 10; z += 3.4) b.at({ y: UPPER - 0.14, z }, (m) => deckLamp(m, { d: 1.1 }));
  b.light([0, UPPER - 0.6, -4], { color: '#ffd9a0', intensity: 40, range: 9 }).light([0, UPPER - 0.6, 5], { color: '#ffd9a0', intensity: 40, range: 9 }).light([0, UPPER + 2, 8], { color: '#ffcf80', intensity: 30, range: 9 });
}

/** Boards, strings of lamps, flags, rings, fenders and ground tackle. */
function dressing(b: ModelBuilderApi): void {
  for (const s of [1, -1]) {
    b.sign('BOĞAZ TURU', 5.6, 0.72, { x: s * (B / 2 - 0.04), y: UPPER + 0.2, z: 1.4, ry: s * (-Math.PI / 2), background: '#b4262c', color: '#fdf3d8', font: 'serif', glow: 0.7 });
    b.sign('LALE SULTAN', 2.6, 0.42, { x: s * (form.half(-9.6, 1.55) + 0.1), y: 1.32, z: -9.6, ry: s * (-Math.PI / 2 + 0.12), background: '#f3f1ea', color: '#1d3150', font: 'serif', glow: 0 });
    b.sign('İST 0934', 1.1, 0.24, { x: s * (form.half(11.4, 0.9) + 0.05), y: 0.78, z: 11.4, ry: s * (-Math.PI / 2 - 0.07), background: '#f3f1ea', color: '#17191c', font: 'sans', glow: 0 });
  }
  // Festoons from the masthead forward to the bridge front and aft to a pole at the stern.
  const top: Vec3 = [0, UPPER + 5, HELM[2] + 0.3], pole: Vec3 = [0, UPPER + 2.75, Z1 - 0.15];
  b.mat('steel').tube([[0, UPPER, pole[2]], pole], 0.04, { segments: 6 });
  for (const s of b.detail ? [1, -1] : []) {
    const end: Vec3 = [s * (B / 2 - 0.9), UPPER + 2.55, 3.8], tail: Vec3 = [s * (B / 2 - 0.45), UPPER + 2.33, 12.2];
    for (const [a, c, sag, n] of [[top, end, 0.5, 9], [end, tail, 0.22, 8]] as const) {
      b.mat('iron-black').cable(a, c, sag, 0.008, 8);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        b.mat('lamp').sphere(0.06, { x: a[0] + (c[0] - a[0]) * t, y: a[1] + (c[1] - a[1]) * t - 4 * sag * t * (1 - t) - 0.08, z: a[2] + (c[2] - a[2]) * t, segments: 6 });
      }
    }
  }
  if (!b.detail) return lamps(b);
  b.mirrorX((m) => {
    for (const z of [-4.6, 6.4]) m.at({ x: half(z) - 0.03, y: UPPER + 0.55, z, ry: -Math.PI / 2 }, (t) => lifeRing(t, { r: 0.34 }));
    for (const t of [-0.3, -0.12, 0.06, 0.24, 0.38]) m.at({ x: form.half(t * L, 0.65) + 0.08, y: 0.65, z: t * L, ry: -Math.PI / 2 }, (s) => tyreFender(s, { r: 0.38, rope: 0.35 }));
    m.at({ x: 2.2, y: UPPER, z: -4.2, ry: Math.PI / 2 }, (t) => lifeRaft(t));
  });
  b.at({ y: MAIN, z: -11.8 }, (m) => bollards(m, { size: 1 }));
  b.at({ x: 1.1, y: MAIN + 0.1, z: -12 }, (m) => anchor(m, { size: 0.8 }));
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.25 }, (m) => ensign(m, { w: 1.8, staff: 2.8 }));
  b.at({ y: form.sheer(form.bow) - 0.1, z: form.bow + 0.5 }, (m) => ensign(m, { w: 0.6, staff: 1.4 }));
  lamps(b);
}

function lamps(b: ModelBuilderApi): void {
  navigationLights(b, { side: [1.8, UPPER + 1.7, HELM[2]], mast: [0, UPPER + 5.35, HELM[2] + 0.45], stern: [0, UPPER + 0.25, Z1 + 0.03], r: 0.08 });
}
