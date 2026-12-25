import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  bulwark, deck, deckBench, dip, ensign, house, housePlan, hull, hullColliders, hullForm, lifeRing, mast, navigationLights, PALETTE, propeller,
  railing, searchlight, shipsWheel, stemPost, strake, tyreFender, bollards,
} from '@kit/boat/index.ts';

const L = 17;
const CREAM = 'wood-painted#f1ede0', BLUE = 'wood-painted#1f5f8b', RED = 'wood-painted#8a2a20', WOOD = 'wood-dark#9a5c30';
const form = hullForm({ length: L, beam: 5, draft: 1.1, freeboard: 1.0, bowRise: 0.95, sternRise: 0.3, sheerBow: 0.55, entry: 0.42, bowShape: 0.8, run: 0.3, rake: 1.9, stem: 0.55, stern: 'cruiser', sternShape: 0.45, sternRake: 1.1, transomFoot: 0, fullness: 3, flare: 0.3 });
export const MAIN = 0.7, ROOF = MAIN + 2.23;
/** Saloon: width, length and the z of its middle. */
const SW = 3.9, SD = 8.8, SZ = 0.6;
export const HELM: Vec3 = [0, ROOF, -2.55];

/** The wooden motor of the short crossings: windowed saloon, benches on its roof, varnished wheelhouse on top. */
export function draw(b: ModelBuilderApi): void {
  hull(b, form, { side: CREAM, bottom: RED, boot: { paint: RED, height: 0.16 }, stripe: { paint: BLUE, height: 0.17, below: 0.1 } });
  strake(b, form, { below: 0.04, radius: 0.07, paint: PALETTE.varnish });
  strake(b, form, { below: 0.34, radius: 0.05, paint: PALETTE.varnish });
  bulwark(b, form, { deck: MAIN, paint: BLUE, cap: PALETTE.varnish, capWidth: 0.16 });
  deck(b, form, { y: MAIN, inset: 0.05, paint: 'wood-deck#a58761' });
  stemPost(b, form, { r: 0.09, rise: 0.3 });
  hullColliders(b, form, MAIN, 4);
  saloon(b);
  wheelhouse(b);
  if (b.lod === 2) return;
  propeller(b, null, [0, -0.65, L * 0.43], { r: 0.38 });
  topside(b);
  decks(b);
  if (b.detail) gear(b);
  else signs(b);
}

function saloon(b: ModelBuilderApi): void {
  b.at({ y: MAIN, z: SZ }, (m) => house(m, {
    plan: housePlan(SW, SD, { front: 0.55, facets: 5 }), h: 2.15, paint: CREAM, frame: WOOD, interior: m.lod ? undefined : '#e3d3b0', glass: m.lod ? 'window' : 'glass', collide: true,
    windows: { w: 0.64, h: 0.85, sill: 0.82, gap: 0.2 }, doors: [{ x: 0, z: -SD / 2, w: 0.85, h: 1.9 }, { x: 0, z: SD / 2, w: 0.95, h: 1.9 }],
    roof: { overhang: 0.24, thickness: 0.08, paint: '#cfccbf', edge: WOOD }, skirt: { h: 0.22, paint: WOOD },
  }));
}

function wheelhouse(b: ModelBuilderApi): void {
  b.at({ y: ROOF, z: HELM[2] }, (m) => {
    house(m, {
      plan: housePlan(2, 1.9, { front: 0.5, facets: 5 }), h: 1.95, paint: WOOD, frame: CREAM, interior: m.lod ? undefined : 'wood-dark#b07a48', glass: m.lod ? 'window' : 'glass', collide: true,
      windows: { w: 0.48, h: 0.68, sill: 0.98, gap: 0.1 }, doors: [{ x: 0, z: 0.95, w: 0.7, h: 1.75 }], roof: { overhang: 0.2, thickness: 0.08, paint: CREAM, edge: BLUE },
    });
    if (m.lod === 2) return;
    shipsWheel(m, [0, 1.0, -0.5], { r: 0.3 });
    m.anchor('seat.driver', [0, 0.45, 0]).light([0, 1.7, 0], { color: '#ffcf94', intensity: 8, range: 4 });
  });
}

/** Signs, mast, lamp and exhaust above. */
function topside(b: ModelBuilderApi): void {
  const y = ROOF + 2.03;
  dip(b, WOOD).box(2.3, 0.34, 0.07, { y: y + 0.01, z: HELM[2] - 0.82, bevel: 0.02 });
  b.sign('ÜSKÜDAR - BEŞİKTAŞ', 2.2, 0.27, { y: y + 0.18, z: HELM[2] - 0.87, background: '#f1ede0', color: '#1f4d7a', font: 'serif', glow: 0.8 });
  for (const s of [1, -1]) b.sign('ÜSKÜDAR - BEŞİKTAŞ MOTORU', 3.6, 0.24, { x: s * (SW / 2 + 0.27), y: ROOF - 0.13, z: SZ, ry: s * (-Math.PI / 2), background: '#1f4d7a', color: '#f3efe2', font: 'sans', glow: 0.5 });
  b.at({ y: y + 0.04, z: HELM[2] + 0.45 }, (m) => mast(m, { h: 1.9, r: 0.045, lamps: 1, radar: false, yard: 0.8, paint: PALETTE.varnish }));
  b.at({ y: y + 0.08, z: HELM[2] - 0.5 }, (m) => searchlight(m, { r: 0.13 }));
  b.mat('iron-black').cylinder(0.14, 1.1, { x: 1.1, y: ROOF, z: 4.3, segments: 10 }).cylinder(0.17, 0.08, { x: 1.1, y: ROOF + 1.1, z: 4.3, segments: 10 });
}

function decks(b: ModelBuilderApi): void {
  // Open benches on the roof behind the wheelhouse, a rail all round.
  const x = SW / 2 + 0.05, z0 = SZ - SD / 2 + 0.55, z1 = SZ + SD / 2 + 0.1;
  railing(b, [[x, ROOF, z0], [x, ROOF, z1], [-x, ROOF, z1], [-x, ROOF, z0], [x, ROOF, z0]], { height: 0.92, bars: 2, paint: PALETTE.white, hand: PALETTE.varnish, spacing: b.detail ? 1.45 : 3, collide: true });
  const roof = [-0.3, 0.95, 2.2, 3.45].flatMap((z) => [-0.95, 0.95].map((bx) => ({ x: bx, y: ROOF, z })));
  if (b.detail) for (const p of roof) b.at(p, (m) => deckBench(m, { w: 1.55, wood: WOOD }));
  else for (const p of roof) dip(b, WOOD).box(1.55, 0.45, 0.45, { ...p, skip: 'b' });
  roof.slice(0, 6).forEach((p, i) => b.anchor(`sit.${i + 1}`, [p.x, p.y + 0.42, p.z]));
  // Benches in the saloon and on the open stern.
  const inner = [-2.3, -1.1, 0.1, 1.3, 2.5, 3.7].flatMap((z) => [-1.02, 1.02].map((bx) => ({ x: bx, y: MAIN, z })));
  if (b.detail) for (const p of inner) b.at(p, (m) => deckBench(m, { w: 1.45, wood: WOOD }));
  if (b.detail) b.at({ y: MAIN, z: 6.9 }, (m) => deckBench(m, { w: 2.6, wood: WOOD }));
  b.anchor('sit.7', [0, MAIN + 0.42, 6.9]);
  if (b.detail) for (const z of [-1.5, 1.5, 3.5]) b.mat('lamp').box(0.14, 0.05, 0.7, { y: ROOF - 0.14, z });
  b.light([0, ROOF - 0.5, 0.6], { color: '#ffd9a0', intensity: 30, range: 7 }).light([0, ROOF + 1.6, 3], { color: '#ffd9a0', intensity: 18, range: 7 });
}

function gear(b: ModelBuilderApi): void {
  const x = SW / 2 + 0.11;
  b.mirrorX((m) => {
    for (const z of [0.4, 3.4]) m.at({ x, y: ROOF + 0.45, z, ry: -Math.PI / 2 }, (t) => lifeRing(t, { r: 0.31 }));
    for (const z of [-4.6, -1.9, 1.1, 4.1, 6.4]) m.at({ x: form.half(z, 0.55) + 0.09, y: 0.55, z, ry: -Math.PI / 2 }, (t) => tyreFender(t, { r: 0.3, rope: 0.35 }));
  });
  b.at({ y: MAIN, z: -6.6 }, (m) => bollards(m, { size: 0.7 }));
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.2 }, (m) => ensign(m, { w: 1.1, staff: 1.9 }));
  signs(b);
  for (const s of [1, -1]) {
    b.sign('İST 2147', 0.8, 0.17, { x: s * (form.half(5.6, 0.6) + 0.04), y: 0.52, z: 5.6, ry: s * (-Math.PI / 2 - 0.06), background: '#f1ede0', color: '#17191c', font: 'sans', glow: 0 });
  }
}

/** Names and lamps: what still reads from across the strait. */
function signs(b: ModelBuilderApi): void {
  const z = -L * 0.34, h = form.sheer(z) - 0.62, turn = Math.atan2(form.half(z + 0.4, h) - form.half(z - 0.4, h), 0.8);
  for (const s of [1, -1]) b.sign('YADİGÂR', 1.6, 0.3, { x: s * (form.half(z, h) + 0.04), y: h - 0.12, z, ry: s * (-Math.PI / 2 + turn), background: '#f1ede0', color: '#8a2a20', font: 'serif', glow: 0 });
  navigationLights(b, { side: [1.2, ROOF + 1.55, HELM[2] - 0.2], mast: [0, ROOF + 3.95, HELM[2] + 0.55], stern: [0, form.sheer(form.stern) + 0.12, form.stern - 0.1], r: 0.06 });
}
