import type { ModelBuilderApi, Vec3 } from '@contracts';
import { deckLamp, helmDesk, helmSeat, house, housePlan, portholes, shipsWheel } from './cabins.ts';
import { propeller, rudder } from './drives.ts';
import { anchor, bollards, companionway, deckBench, ensign, gangway, lifeRaft, lifeRing, railing, tyreFender, ventilator, wallColliders } from './fittings.ts';
import { hullForm, type HullForm } from './hull.ts';
import { each, mirrored, type Place } from './layout.ts';
import { funnel, mast, navigationLights, searchlight } from './masts.ts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { bulwark, deck, hull, hullColliders, strake } from './skin.ts';

export interface ClassicFerryOptions {
  name?: string;
  hull?: Paint;
  bottom?: Paint;
  band?: Paint;
  funnel?: Paint;
  funnelTop?: Paint;
}

/** Heights of the walkable floors of {@link classicFerry} above the water. */
export const CLASSIC_FERRY = {
  length: 67, beam: 12.6, draft: 2.7,
  main: 1.75, upper: 4.4, top: 7.05,
  /** Where the helmsman stands. */
  helm: [0, 7.05, -10.6] as Vec3,
} as const;

const { main: MAIN, upper: UPPER, top: TOP } = CLASSIC_FERRY;
/** Lower stairs: foot to head, forward pair climbs aft, after pair climbs forward. */
const STAIRS = [{ x: 3.1, z: -22, ry: 0 }, { x: -3.1, z: -22, ry: 0 }, { x: 3.1, z: 22.6, ry: Math.PI }, { x: -3.1, z: 22.6, ry: Math.PI }] as const;
const RISE = UPPER - MAIN, RUN = Math.round(RISE / 0.2) * 0.26;
const BRIDGE_STAIR = { x: 0, z: 17.6 };

/** The Bosphorus ferry everybody means by "vapur": 67 m, two walkable decks with wooden benches, open ends for tea in the wind, a bridge and a raked funnel. */
export function classicFerry(b: ModelBuilderApi, o: ClassicFerryOptions = {}): void {
  const form = hullForm({
    length: CLASSIC_FERRY.length, beam: 12.2, draft: CLASSIC_FERRY.draft, freeboard: MAIN + 0.12, bowRise: 1.55, sternRise: 0.95, sheerBow: 0.24, sheerStern: 0.17,
    entry: 0.34, bowShape: 0.86, rake: 4.2, stem: 0.42, stern: 'cruiser', run: 0.3, sternShape: 0.62, sternRake: 3.4, transomFoot: 0.25, fullness: 4.2, flare: 0.35,
  });
  const white = o.hull ?? PALETTE.white, band = o.band ?? PALETTE.ochre;
  hull(b, form, { side: white, bottom: o.bottom ?? PALETTE.black, boot: { paint: o.bottom ?? PALETTE.black, height: 0.42 }, stripe: { paint: band, height: 0.16, below: 0.26 } });
  strake(b, form, { y: MAIN - 0.05, radius: 0.17, paint: PALETTE.black, from: -31.5, to: 30.5 });
  hullColliders(b, form, MAIN, 4);
  underwater(b);
  mainDeck(b, form, white, band);
  upperDeck(b, form, white, band);
  topDeck(b, form, o, white);
  shipName(b, form, o.name ?? 'ERGUVAN');
}

function underwater(b: ModelBuilderApi): void {
  propeller(b, 'propeller', [0, -1.35, 29.1], { r: 1.1, blades: 4 });
  rudder(b, 'rudder', [0, 0.1, 29.7], { h: 2.3, chord: 1.6 });
  if (b.detail) b.mat('steel').tube([[0, -1.35, 23], [0, -1.35, 29.2]], 0.11, { segments: 6 });
}

/** Ship's side between two stations, as a path on a deck. */
const side = (form: HullForm, y: number, from: number, to: number, inset: number): Vec3[] => form.edge({ y: () => MAIN, from, to, inset, count: 14 }).map(([x, , z]) => [x, y, z] as const);

function mainDeck(b: ModelBuilderApi, form: HullForm, white: Paint, band: Paint): void {
  deck(b, form, { y: MAIN, paint: 'wood-deck#8d7a63', inset: 0.06 });
  bulwark(b, form, { deck: MAIN, paint: white, cap: PALETTE.varnish, capWidth: 0.16, to: -17.6 });
  bulwark(b, form, { deck: MAIN, paint: white, cap: PALETTE.varnish, capWidth: 0.16, from: 22.2 });
  // Open sides with two gates each; the bow and stern plating is high enough without a rail.
  const runs: Array<[number, number]> = [[-22.5, -15.4], [-13.2, 13.2], [15.4, 24.5]];
  for (const [from, to] of runs) {
    const path = side(form, MAIN, from, to, 0.12);
    railing(b, path, { collide: true, bars: 3, spacing: 1.5 });
    railing(b, mirrored(path), { collide: true, bars: 3, spacing: 1.5 });
  }
  for (const [from, to] of [[form.bow + 0.4, -22.5], [24.5, form.stern - 0.05]] as const) {
    const path = side(form, MAIN, from, to, 0.1);
    wallColliders(b, path, 1.5);
    wallColliders(b, mirrored(path), 1.5);
  }
  b.at({ y: MAIN, z: 0 }, (m) => {
    house(m, {
      plan: housePlan(8.6, 32, { front: 0.9, back: 0.9, facets: 5 }), h: RISE - 0.16, paint: white, interior: '#ece6d4', frame: PALETTE.varnish, glass: 'glass',
      windows: { w: 1.25, h: 1, sill: 0.92, gap: 0.3 }, skirt: { h: 0.22, paint: band }, collide: true, roof: false,
      doors: [{ x: 0, z: -16, w: 1.6, h: 2 }, { x: 0, z: 16, w: 1.6, h: 2 }, { x: 4.3, z: -14.3, w: 1.2 }, { x: -4.3, z: -14.3, w: 1.2 }, { x: 4.3, z: 14.3, w: 1.2 }, { x: -4.3, z: 14.3, w: 1.2 }],
    });
    engineCasing(m, RISE - 0.16);
  });
  // Posts carry the upper deck over the side walks.
  if (b.lod < 2) {
    dip(b, white);
    for (let z = -21; z <= 21; z += 3.5) b.mirrorX((m) => m.cylinder(0.06, RISE - 0.15, { x: form.half(z, MAIN) - 0.16, y: MAIN, z, segments: 6, caps: false }));
  }
  if (b.lod === 2) {
    dip(b, white);
    for (let z = -21; z <= 21; z += 7) b.mirrorX((m) => m.cylinder(0.09, RISE - 0.15, { x: form.half(z, MAIN) - 0.16, y: MAIN, z, segments: 3, caps: false }));
  }
  for (const s of STAIRS) b.at({ x: s.x, y: MAIN, z: s.z, ry: s.ry }, (m) => companionway(m, { w: 1.15, h: RISE, paint: '#6f7a78' }));
  b.mirrorX((m, k) => {
    for (const z of [-14.3, 14.3]) m.at({ x: form.half(z, MAIN) - 0.02, y: MAIN, z, ry: -Math.PI / 2 }, (g) => gangway(g, `gangway.${k > 0 ? 'right' : 'left'}.${z < 0 ? 'front' : 'back'}`, { length: 1.7, w: 1.9 }));
    if (m.detail) for (const z of [-29.2, 28.6, -19.6, 19.8]) m.at(form.half(z, MAIN) - 0.55, MAIN, z, (q) => bollards(q, { size: 0.9 }));
    m.at({ x: form.half(-28.6, 1.9) - 0.02, y: 1.5, z: -28.6, ry: -Math.PI / 2 - 0.42 }, (q) => q.at({ rx: 0.18 }, (r) => anchor(r, { size: 1.2 })));
  });
  if (b.detail) b.mat('iron-black').at(0, MAIN, -29.4, (m) => m.box(1.1, 0.5, 0.8).at({ x: -0.8, y: 0.5, rz: -Math.PI / 2 }, (d) => d.lathe([[0.3, 0], [0.3, 0.1], [0.16, 0.2], [0.16, 0.42], [0.22, 0.5], [0.22, 1.1], [0.16, 1.18], [0.16, 1.4], [0.3, 1.5], [0.3, 1.6]], { segments: 10 })));
}

/** Block over the engine room in the middle of the saloon, with the tea counter on its after side. */
function engineCasing(b: ModelBuilderApi, h: number): void {
  b.collideBox(2.6, h, 5).collideBox(2.6, 1.05, 0.6, { z: 3.6 }).anchor('npc.teaman', [0, 0, 3.05], Math.PI).anchor('counter.tea', [0, 0, 4.4], 0);
  if (b.lod === 2) return;
  dip(b, 'wood-dark#7a4a2c').box(2.6, 1.05, 5);
  dip(b, '#ece6d4').box(2.6, h - 1.05, 5, { y: 1.05, skip: 'tb' });
  if (!b.detail) return;
  b.at(0, 0, 3.6, (m) => {
    m.mat('wood-dark').box(2.6, 1, 0.55).mat('marble').box(2.7, 0.05, 0.65, { y: 1 });
    m.mat('brass').cylinder(0.17, 0.42, { x: -0.8, y: 1.05, segments: 12 }).mat('steel').lathe([[0.17, 0], [0.12, 0.08], [0.13, 0.22], [0, 0.24]], { x: -0.8, y: 1.47, segments: 12 });
    m.mat('glass-lit', '#c8501e');
    for (let i = 0; i < 8; i++) m.cylinder(0.022, 0.08, { x: -0.2 + (i % 4) * 0.12, y: 1.07, z: -0.1 + (i > 3 ? 0.12 : 0), segments: 6 });
    m.sign('ÇAY · SİMİT · TOST', 2.3, 0.34, { y: h - 0.62, z: -1.08, ry: Math.PI, background: '#6b2a1a', color: '#f6e7c0', font: 'display', glow: 0.8 });
  });
}

function upperDeck(b: ModelBuilderApi, form: HullForm, white: Paint, band: Paint): void {
  const half = (z: number): number => {
    // Follows the hull but ends in a flat curve above the open bow and stern.
    const a = Math.min(1, Math.max(0, (z + 23.6) / 5)), c = Math.min(1, Math.max(0, (28.4 - z) / 5));
    return Math.min(form.half(z, MAIN) + 0.12, 6.15) * Math.min(0.72 + 0.28 * Math.sqrt(1 - (1 - a) ** 2), 0.66 + 0.34 * Math.sqrt(1 - (1 - c) ** 2));
  };
  const holes = STAIRS.map((s) => ({ x: s.x, z: s.z + (s.ry ? -1 : 1) * (RUN / 2 + 0.2), w: 1.3, d: RUN - 0.2 }));
  const [from, to] = [-23.6, 28.4];
  deck(b, form, { y: UPPER, from, to, half, holes, thickness: 0.16, paint: 'wood-deck#92806a', edge: band, ceiling: '#eee9da', collide: true });
  // Rail around the open fore and after decks.
  const rim = (z0: number, z1: number): Vec3[] => form.stations(8, z0, z1).map((z) => [half(z) - 0.1, UPPER, z] as const);
  const front = [...rim(from + 0.05, -12.6).reverse(), ...mirrored(rim(from + 0.05, -12.6))], back = [...rim(12.6, to - 0.05), ...mirrored(rim(12.6, to - 0.05)).reverse()];
  for (const path of [front, back]) railing(b, path, { collide: true, hand: PALETTE.varnish, bars: 3, spacing: 1.4 });
  for (const h of holes) wellRail(b, h, UPPER, Math.sign(h.z) * 1);
  b.at({ y: UPPER }, (m) => house(m, {
    plan: housePlan(11.7, 25.2, { front: 0.8, back: 0.8, facets: 7 }), h: TOP - UPPER - 0.16, paint: white, interior: '#ece6d4', frame: PALETTE.varnish, glass: 'glass',
    windows: { w: 1.35, h: 1.05, sill: 0.9, gap: 0.26 }, skirt: { h: 0.12, paint: band }, collide: true, roof: false,
    doors: [{ x: 0, z: -12.6, w: 1.6 }, { x: 0, z: 12.6, w: 1.6 }],
  }));
  b.at({ x: BRIDGE_STAIR.x, y: UPPER, z: BRIDGE_STAIR.z, ry: Math.PI }, (m) => companionway(m, { w: 0.9, h: TOP - UPPER, paint: '#6f7a78' }));
  if (b.lod < 2) {
    dip(b, white);
    for (const z of [-21, -17, 15.4, 19.4, 23.4, 26.6]) b.mirrorX((m) => m.cylinder(0.05, TOP - UPPER - 0.12, { x: half(z) - 0.22, y: UPPER, z, segments: 6, caps: false }));
  }
  benches(b);
  saloonLamps(b);
}

/** Rail on three sides of a stair head; the open side is where the stair arrives. */
function wellRail(b: ModelBuilderApi, h: { x: number; z: number; w: number; d: number }, y: number, open: number): void {
  const [x, z] = [h.w / 2 + 0.05, h.d / 2 + 0.05];
  const s = open;
  railing(b, [[h.x - x, y, h.z - s * z], [h.x - x, y, h.z + s * z], [h.x + x, y, h.z + s * z], [h.x + x, y, h.z - s * z]], { collide: true, bars: 2, spacing: 1.2 });
}

function benches(b: ModelBuilderApi): void {
  const places: Array<Place & { paired?: boolean }> = [];
  let n = 0;
  const sit = (x: number, y: number, z: number, yaw: number, w: number): void => {
    // The sitter faces along his yaw; three places on a bench of 1.8 m.
    for (const k of w > 1.2 ? [-0.6, 0, 0.6] : [0]) b.anchor(`sit.${++n}`, [x + k * Math.cos(yaw), y + 0.42, z - k * Math.sin(yaw)], yaw);
  };
  const put = (x: number, y: number, z: number): void => {
    places.push({ x, y, z: z - 0.33, paired: true }, { x, y, z: z + 0.33, ry: Math.PI, paired: true });
    b.collideBox(1.8, 0.45, 1.05, { x, y, z }).collideBox(1.8, 0.9, 0.08, { x, y, z });
    sit(x, y, z - 0.3, 0, 1.8);
    sit(x, y, z + 0.3, Math.PI, 1.8);
  };
  // Side walks: the famous outside benches with the feet at the rail.
  for (const s of [1, -1]) for (let z = -11.6; z < 12; z += 2.1) {
    places.push({ x: s * 4.68, y: MAIN, z, ry: (-s * Math.PI) / 2 });
    sit(s * 4.62, MAIN, z, (-s * Math.PI) / 2, 1.8);
  }
  for (const s of [1, -1]) for (let z = -11.4; z < 12.5; z += 1.9) if (Math.abs(z) > 3.4 && !(z > 3 && z < 5.6)) put(s * 3.25, MAIN, z);
  for (const s of [1, -1]) for (let z = -10.6; z < 11.4; z += 1.9) {
    put(s * 4.55, UPPER, z);
    put(s * 1.75, UPPER, z);
  }
  // Open decks above, bow and stern.
  for (const z of [-20.8, -16.2, -14.4]) put(0, UPPER, z);
  for (const s of [1, -1]) {
    for (const z of [20.6, 22.5, 24.4]) put(s * 1.35, UPPER, z);
    for (const z of [-15.2, 15]) put(s * 4.3, UPPER, z);
    places.push({ x: s * 1.4, y: MAIN, z: -25.6, ry: Math.PI }, { x: s * 1.6, y: MAIN, z: 26.6 });
    sit(s * 1.4, MAIN, -25.6, Math.PI, 1.8);
    sit(s * 1.6, MAIN, 26.6, 0, 1.8);
  }
  b.instances(places, (m) => deckBench(m));
  // Back-to-back pairs share one seat block and one back.
  for (const p of places) if (!p.paired) b.at(p, (m) => m.collideBox(1.8, 0.45, 0.5).collideBox(1.8, 0.9, 0.08, { z: 0.27 }));
}

function saloonLamps(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const at: Array<{ x: number; y: number; z: number }> = [];
  for (let z = -12; z <= 12; z += 4) for (const x of [-2.4, 2.4]) at.push({ x, y: UPPER - 0.16, z }, { x: x * 1.3, y: TOP - 0.16, z: z * 0.9 });
  for (const s of [-1, 1]) for (let z = -18; z <= 21; z += 6.5) at.push({ x: s * 5.2, y: UPPER - 0.16, z });
  for (const z of [-17, 16.4, 21, 25]) at.push({ x: -2.6, y: TOP - 0.16, z }, { x: 2.6, y: TOP - 0.16, z });
  each(b, at, (m) => deckLamp(m));
  for (const z of [-9, 0, 9]) b.light([0, UPPER - 0.6, z * 1.1], { color: '#ffdca6', intensity: 60, range: 14 }).light([0, TOP - 0.6, z], { color: '#ffdca6', intensity: 60, range: 14 });
  b.light([0, TOP - 0.7, 21], { color: '#ffdca6', intensity: 50, range: 13 }).light([0, TOP - 0.7, -18], { color: '#ffdca6', intensity: 40, range: 12 }).light([0, 3.9, -24], { color: '#ffdca6', intensity: 30, range: 10 });
}

function topDeck(b: ModelBuilderApi, form: HullForm, o: ClassicFerryOptions, white: Paint): void {
  const half = (z: number): number => {
    const a = Math.min(1, Math.max(0, (z + 22.4) / 4)), c = Math.min(1, Math.max(0, (27.6 - z) / 4));
    return 6.2 * Math.min(0.7 + 0.3 * Math.sqrt(1 - (1 - a) ** 2), 0.72 + 0.28 * Math.sqrt(1 - (1 - c) ** 2)) * Math.min(1, (form.half(z, MAIN) + 0.2) / 6.1);
  };
  const [from, to] = [-22.4, 27.6];
  const well = { x: 0, z: BRIDGE_STAIR.z - RUN / 2 - 0.2, w: 1.05, d: RUN - 0.2 };
  deck(b, form, { y: TOP, from, to, half, holes: [well], thickness: 0.16, paint: '#8d9a92', edge: white, ceiling: '#eee9da', collide: true });
  wellRail(b, well, TOP, 1);
  const rim = form.stations(10, -15.5, 20.5).map((z): Vec3 => [half(z) - 0.25, TOP, z]);
  const loop = [...rim, ...mirrored(rim).reverse()];
  railing(b, [...loop, rim[0]!], { collide: true, bars: 2, spacing: 1.8 });
  b.at({ y: TOP, z: -11.2 }, (m) => bridge(m, white));
  b.at({ y: TOP, z: 1.6 }, (m) => {
    // Casing under the funnel, with skylights.
    dip(m, white).extrude(housePlan(3.2, 7.4, { front: 0.7, back: 0.7 }), 0.75, { caps: 'top' }).collideBox(3.2, 0.75, 7.4);
    m.at({ y: 0.7, z: -0.5 }, (f) => funnel(f, { h: 6.1, w: 2.3, d: 3.5, rake: 0.13, body: o.funnel ?? PALETTE.ochre, top: o.funnelTop ?? PALETTE.black, topShare: 0.34 }));
    m.collideCylinder(1.35, 6, { y: 0.7, z: -0.2 });
    m.anchor('exhaust', [0, 7, 0.4]);
    if (m.detail) for (const [x, z] of [[1, 2.6], [-1, 2.6], [1, -3], [-1, -3]] as const) m.at(x, 0.75, z, (v) => ventilator(v, { cowl: true, h: 0.9, r: 0.17, paint: white, mouth: o.funnel ?? PALETTE.ochre }));
  });
  b.at({ y: TOP, z: -7.4 }, (m) => mast(m, { h: 8.6, rake: 0.1, radar: true, lamps: 2, stays: [[2.6, 0, 3], [-2.6, 0, 3], [0, 3, -8]] }));
  b.at({ y: TOP, z: 19 }, (m) => mast(m, { h: 4.6, rake: 0.1, radar: false, lamps: 1, r: 0.07 }));
  const rafts = [6.8, 8.4, 10, 11.6].flatMap((z) => [1, -1].map((s) => ({ x: s * 4.7, y: TOP, z })));
  each(b, rafts, (m) => {
    m.collideBox(1.2, 0.8, 0.7);
    if (m.lod < 2) lifeRaft(m);
  });
  if (b.lod < 2) {
    b.at(0, UPPER + 0.98, 0, (m) => each(m, ringPlaces(form), (r) => lifeRing(r)));
  }
  if (b.detail) {
    const row = Array.from({ length: 13 }, (_, i) => -18 + i * 3 + 1.5).flatMap((z) => [1, -1].map((s) => ({ x: s * (form.half(z, 1) + 0.01), y: 1, z, ry: (-s * Math.PI) / 2 })));
    each(b, row, (m) => portholes(m, 1, 0, { rim: PALETTE.steel, r: 0.15 }));
    const y = MAIN - 0.35;
    each(b, [-19, -9.5, 0, 9.5, 19].flatMap((z) => [1, -1].map((s) => ({ x: s * (form.half(z, y) + 0.17), y, z, ry: (-s * Math.PI) / 2 }))), (m) => tyreFender(m, { r: 0.45, rope: 0.35 }));
  }
  b.at(0, form.sheer(form.stern), form.stern - 0.35, (m) => ensign(m, { w: 2.4, staff: 3.4, rake: 0.32 }));
  if (b.detail) b.at(0, form.sheer(form.bow), form.bow + 0.5, (m) => dip(m, PALETTE.white).tube([[0, 0, 0], [0, 2.4, -0.35]], 0.03, { segments: 5 }));
  navigationLights(b, { side: [2.8, TOP + 2.12, -11.95], mast: [0, TOP + 2.75, -12.6], stern: [0, UPPER + 0.3, 28.5], r: 0.09 });
}

/** Life rings on the outside of the upper saloon and on the after rail. */
function ringPlaces(form: HullForm): Array<{ x: number; y: number; z: number; ry: number }> {
  const out: Array<{ x: number; y: number; z: number; ry: number }> = [];
  for (const s of [1, -1]) {
    for (const z of [-15.8, 17.4, 24.2]) out.push({ x: s * (Math.min(form.half(z, MAIN) + 0.12, 6.15) + 0.0), y: -0.45, z, ry: (-s * Math.PI) / 2 });
    out.push({ x: s * 2.72, y: TOP - UPPER + 0.15, z: -11.35, ry: (-s * Math.PI) / 2 });
  }
  return out;
}

/** Wheelhouse of dark wood windows with open wings; the origin is its floor. */
function bridge(b: ModelBuilderApi, white: Paint): void {
  house(b, {
    plan: housePlan(5.4, 3.6, { front: 0.9, facets: 7 }), h: 2.35, paint: white, interior: 'wood-dark#8a5a38', frame: PALETTE.varnish, glass: 'glass', collide: true,
    windows: { w: 0.78, h: 0.95, sill: 1.02, gap: 0.12 }, doors: [{ x: 2.7, z: 0.9, w: 0.8, h: 1.95 }, { x: -2.7, z: 0.9, w: 0.8, h: 1.95 }],
    roof: { overhang: 0.45, thickness: 0.12, paint: white },
  });
  dip(b, 'wood-deck#7c5f45').box(5.2, 0.02, 3.4);
  b.collideBox(2.8, 0.95, 0.6, { z: -0.85 });
  if (b.lod === 2) return;
  b.at({ z: -0.75 }, (m) => helmDesk(m, { w: 2.8, screens: 3 }));
  shipsWheel(b, [0, 1.05, -0.38], { r: 0.5 });
  b.at({ x: 1.5, z: 0.35 }, (m) => helmSeat(m, { h: 0.62 }));
  b.anchor('seat.driver', [0, 0, 0.25]).anchor('door.bridge', [3.4, 0, 0.9], Math.PI / 2);
  b.at({ y: 2.47, z: -0.9 }, (m) => searchlight(m, { r: 0.24, real: true }));
  if (b.detail) b.at({ y: 2.47 }, (m) => { m.mat('brass').at({ x: 1.2, y: 0.12, z: -0.8, rx: -Math.PI / 2 }, (h) => h.lathe([[0.03, -0.3], [0.04, 0.15], [0.13, 0.35]], { segments: 10, caps: false })); });
  b.light([0, 2, 0.2], { color: '#ffb873', intensity: 12, range: 5 });
}

function shipName(b: ModelBuilderApi, form: HullForm, name: string): void {
  const w = name.length * 0.36, y = 0.98;
  for (const s of [1, -1]) {
    const z = -25, x = form.half(z, y + 0.2);
    const yaw = Math.atan2(form.half(z + 1, y + 0.2) - form.half(z - 1, y + 0.2), 2);
    b.sign(name, w, 0.44, { x: s * (x + 0.04), y, z, ry: s * (-Math.PI / 2 + yaw), background: '#f1efe8', color: '#1a1b1d', font: 'serif', glow: 0 });
  }
  b.at({ y: TOP + 0.02, z: -20.6 }, (m) => m.sign(name, w * 1.1, 0.5, { z: -1.2, background: '#7a4a2c', color: '#f6e7c0', font: 'serif', glow: 0.3 }));
}
