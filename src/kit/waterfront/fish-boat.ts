import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { turkishFlag } from '../props/street/flags.ts';
import { parasol, tableSet } from './seating.ts';
import { many, spread } from './shore.ts';

export interface FishBoatOptions {
  /** Length and beam of the boat. */
  length?: number;
  beam?: number;
  /** Height of the deck above the water; the counter is 0.9 m higher. */
  deck?: number;
  hull?: string;
  roof?: string;
  gold?: string;
  /** Cloth and carpets. */
  cloth?: string;
  name?: string;
}

/** Half width, sheer and keel at `t` = -1 (bow) .. 1 (stern). */
const lines = (t: number, beam: number, deck: number): { x: number; top: number; keel: number } => {
  const k = Math.abs(t);
  return { x: Math.max(0.04, (beam / 2) * (1 - k ** 4 * 0.97)), top: deck + 0.42 + 0.95 * k ** 3, keel: -0.55 + 0.75 * k ** 4 };
};

/** Volute of flat gold carving in the x-y plane, centre at the origin. */
function scroll(b: ModelBuilderApi, r: number, tube: number, turns = 1.4): void {
  const n = b.detail ? 14 : 5;
  b.tube(Array.from({ length: n + 1 }, (_, i): Vec3 => { const t = i / n, a = t * turns * Math.PI * 2; return [Math.cos(a) * r * (1 - t * 0.8), Math.sin(a) * r * (1 - t * 0.8), 0]; }), tube, { segments: b.detail ? 5 : 3 });
}

/** Floating fish sandwich kitchen of Eminönü: carved and gilded boat with domes, griddle and lights, moored along x. Floats at y = 0, serves towards +Z; cooks at `npc.cook.N`, guests at `buy.N`. */
export function fishSandwichBoat(b: ModelBuilderApi, o: FishBoatOptions = {}): void {
  const { length = 11, beam = 3.5, deck = 1.25, hull = '#5d1518', roof = '#8d1f22', gold = '#d9a93c', cloth = '#8b1a1f', name = 'TARİHÎ BALIK EKMEK' } = o, L = length / 2;
  const cabin = length * 0.56, rw = lines(cabin / length, beam, deck).x * 1.82, eave = deck + 2.35;
  b.collideBox(length * 0.9, 1.6, beam * 0.9, { y: deck - 1.6 });
  b.at({ ry: Math.PI / 2 }, (c) => {
    const n = b.lod === 0 ? 16 : b.lod === 1 ? 8 : 4;
    c.mat('wood-painted', hull).loft(Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * 2 - 1, { x, top, keel } = lines(t, beam, deck);
      return { z: t * L, outline: [[0, keel], [x * 0.62, keel + 0.12], [x * 0.95, 0.12], [x, 0.42], [x * 1.04, top], [x * 0.93, top], [x * 0.93, Math.min(deck, top)], [0, Math.min(deck, top)]] as Vec2[] };
    }), { mirror: true, crease: [2, 3, 4, 5, 6], skin: (band) => (band < 2 ? 'metal-painted' : band === 6 ? 'wood-deck' : undefined) });
    if (b.lod === 2) return;
    const rail = (side: number, y: number, out: number): Vec3[] => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1, p = lines(t, beam, deck); return [side * (p.x * 1.04 + out), p.top + y, t * L]; });
    c.mat('gold', gold);
    for (const s of [-1, 1]) { c.tube(rail(s, 0, 0), 0.05, { segments: b.detail ? 6 : 3 }); if (b.detail) c.tube(rail(s, -0.62, 0.0), 0.022, { segments: 4 }); }
    // Curled stem and stern posts.
    for (const s of [-1, 1]) c.at({ y: deck + 1.28, z: s * L, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, (e) => { e.tube([[0.02, -0.9, 0], [0.12, 0, 0], [0.28, 0.42, 0]], 0.07, { segments: 6, elbow: 0.2 }); e.at(0.06, 0.52, 0, (f) => scroll(f, 0.24, 0.06, 1.3)); });
    if (!b.detail) return;
    // Gold carving along both sides: volutes in pairs with a lozenge between.
    for (const s of [-1, 1]) for (const u of spread(9, 0.2)) {
      const p = lines(u, beam, deck), q = lines(u + 0.05, beam, deck), turn = Math.atan2((q.x - p.x) * s, 0.05 * L);
      c.at({ x: s * (p.x * 1.02 + 0.015), y: p.top - 0.32, z: u * L, ry: Math.PI / 2 + turn }, (e) => {
        e.at(-0.27, 0, 0, (f) => scroll(f, 0.17, 0.02)).at({ x: 0.27, ry: Math.PI }, (f) => scroll(f, 0.17, 0.02));
        e.at({ rz: Math.PI / 4 }, (f) => f.box(0.13, 0.13, 0.05, { y: -0.065 }));
      });
    }
  });
  // Pavilion: gilded columns, ogee arches, fringed eaves, painted roof with three domes.
  const bays = Math.max(3, Math.round(cabin / 1.45)), bay = cabin / bays, high = eave - deck;
  if (b.lod === 2) { b.mat('wood-painted', roof).box(cabin + 0.6, 0.5, rw + 0.6, { y: eave }).box(cabin * 0.8, high, rw * 0.6, { y: deck }).mat('gold', gold).dome(0.8, { y: eave + 0.5, segments: 6 }); return; }
  const posts = [-1, 1].flatMap((s) => Array.from({ length: bays + 1 }, (_, i) => ({ x: (i / bays - 0.5) * cabin, y: deck, z: (s * rw) / 2 })));
  many(b, posts, (p) => p.mat('gold', gold).lathe([[0.09, 0], [0.09, 0.08], [0.045, 0.14], [0.06, high * 0.4], [0.04, high * 0.62], [0.05, high * 0.66], [0.09, high * 0.74], [0.09, high * 0.78]], { segments: p.detail ? 10 : 5 }));
  for (const s of [-1, 1]) for (let i = 0; i < bays; i++) b.at({ x: ((i + 0.5) / bays - 0.5) * cabin, y: eave - 0.62, z: (s * rw) / 2, ry: s > 0 ? Math.PI : 0 }, (c) => {
    const holes = [{ x: bay / 2, y: 0, w: bay - 0.2, h: 0.52, shape: 'ogee' as const }];
    c.mat('gold', gold).wall(bay, 0.62, 0.05, holes, { glass: 'none', frame: 'none' });
    if (b.detail) c.at({ z: 0.05, ry: Math.PI }, (e) => e.wall(bay, 0.62, 0.01, holes, { glass: 'none', frame: 'none' }));
  });
  const ew = cabin + 0.9, ed = rw + 0.9, ring = (y: number, g = 0): Vec3[] => [[ew / 2 + g, y, ed / 2 + g], [ew / 2 + g, y, -ed / 2 - g], [-ew / 2 - g, y, -ed / 2 - g], [-ew / 2 - g, y, ed / 2 + g]];
  b.mat('wood-painted', '#efe0b8').box(ew, 0.05, ed, { y: eave });
  b.mat('gold', gold).sweep([[0, 0], [0.05, 0.02], [0.05, 0.1], [0.1, 0.16], [0.1, 0.22], [0, 0.24]], ring(eave), { closed: true });
  // Curved roof: steep at the foot, flat at the top.
  b.mat('wood-painted', roof);
  const tiers: Vec2[] = b.detail ? [[0, 0.2], [0.42, 0.34], [0.72, 0.56], [0.95, 0.86]] : [[0, 0.2], [0.95, 0.86]];
  for (let i = 1; i < tiers.length; i++) {
    const [p, q] = [tiers[i - 1]!, tiers[i]!], lo = ring(eave + p[1], -p[0]), hi = ring(eave + q[1], -q[0]);
    for (let k = 0; k < 4; k++) b.quad(lo[k]!, lo[(k + 1) % 4]!, hi[(k + 1) % 4]!, hi[k]!);
  }
  b.box(ew - 1.9, 0.05, ed - 1.9, { y: eave + 0.83 });
  const dome = (r: number): void => {
    b.mat('gold', gold).cylinder(r * 0.82, r * 0.4, { segments: b.detail ? 16 : 7 }).at(0, r * 0.4, 0, (c) => {
      c.mat('metal-painted', '#1d6d72').lathe([[r * 0.86, 0], [r, r * 0.3], [r * 0.93, r * 0.65], [r * 0.62, r * 1.05], [r * 0.22, r * 1.35], [r * 0.06, r * 1.7], [0, r * 1.75]], { segments: b.detail ? 20 : 8 });
      c.mat('gold', gold).lathe([[r * 0.06, r * 1.65], [r * 0.14, r * 1.8], [r * 0.05, r * 1.95], [r * 0.09, r * 2.05], [0, r * 2.35]], { segments: 8 });
      if (b.detail) c.ring(10, r * 0.86, (d) => d.tube([[0, 0, -0.005], [0, r * 0.3, -r * 0.15], [0, r * 0.65, -r * 0.08], [0, r * 1.05, r * 0.23], [0, r * 1.35, r * 0.63]], 0.014, { segments: 3 }));
    });
  };
  b.at(0, eave + 0.84, 0, () => dome(0.62));
  for (const x of [-1, 1]) b.at(x * (cabin / 2 - 0.55), eave + 0.6, 0, () => dome(0.42));
  // Valance of gold tongues with a bulb between each pair.
  const fringe = [-1, 1].flatMap((s) => spread(Math.floor(ew / 0.24), 0.24).map((x) => ({ x, y: eave - 0.02, z: (s * ed) / 2, ry: s > 0 ? Math.PI : 0 }))).concat([-1, 1].flatMap((s) => spread(Math.floor(ed / 0.24), 0.24).map((z) => ({ x: (s * ew) / 2, y: eave - 0.02, z, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2 }))));
  if (b.detail) many(b, fringe, (c) => c.mat('fabric', cloth).box(0.22, 0.12, 0.012, { y: -0.12 }).mat('gold', gold).at({ y: -0.12, rz: Math.PI / 4 }, (d) => d.box(0.14, 0.14, 0.014, { y: -0.07 })).mat('lamp', '#ffdf9e').sphere(0.026, { x: 0.12, y: 0.06, z: -0.11, segments: 5 }));
  else b.mat('lamp', '#ffdf9e').box(ew, 0.05, ed + 0.02, { y: eave - 0.05 });
  // Kitchen on the side of the quay.
  b.mat('steel').box(cabin * 0.8, 0.86, 0.75, { y: deck, z: rw / 2 - 0.62 }).mat('fabric', cloth).box(cabin * 0.98, 0.62, 0.03, { y: deck + 0.2, z: rw / 2 + 0.04 });
  b.mat('iron-black').box(cabin * 0.5, 0.05, 0.6, { y: deck + 0.86, z: rw / 2 - 0.62 });
  b.mat('steel').box(cabin * 0.5, 0.3, 0.7, { y: eave - 0.55, z: rw / 2 - 0.65, taper: [1, 0.6] }).cylinder(0.13, 1.5, { x: cabin * 0.16, y: eave, z: -0.35, segments: 10 });
  b.sign(name, cabin * 0.7, 0.42, { y: deck + 0.3, z: rw / 2 + 0.065, ry: Math.PI, background: cloth, color: '#f6d67a', glow: 0.7, font: 'serif' });
  for (const x of [-cabin * 0.28, cabin * 0.28]) b.light([x, eave - 0.35, 0.2], { color: '#ffc774', intensity: 120, range: 12, when: 'night' });
  for (const [i, x] of spread(3, cabin * 0.24).entries()) b.anchor(`npc.cook.${i + 1}`, [x, deck, rw / 2 - 1.35], Math.PI).anchor(`buy.${i + 1}`, [x, 1.4, rw / 2 + 1.3]);
  if (!b.detail) return;
  const fish = [-0.18, 0, 0.18].flatMap((z) => spread(12, cabin * 0.04).map((x) => ({ x: x + b.random(-0.02, 0.02), y: deck + 0.91, z: rw / 2 - 0.62 + z, ry: b.random(-0.2, 0.2) })));
  many(b, fish, (c) => c.mat('food', '#b98a5a').box(0.075, 0.022, 0.17, { bevel: 0.008, skip: 'b' }));
  for (let i = 0; i < 14; i++) b.mat('food', '#c98f4c').box(0.13, 0.09, 0.34, { x: cabin * 0.27 + (i % 5) * 0.14, y: deck + 0.86 + Math.floor(i / 5) * 0.085, z: rw / 2 - 0.6, round: 0.04 });
  for (let i = 0; i < 8; i++) b.mat('food', i % 2 ? '#d5e0b0' : '#cf3d2a').sphere(0.05, { x: -cabin * 0.3 - (i % 4) * 0.1, y: deck + 0.9, z: rw / 2 - 0.75 + Math.floor(i / 4) * 0.12, segments: 6 });
  b.mat('kilim').box(cabin * 0.9, 0.012, 1, { y: deck + 0.004, z: -rw / 2 + 0.9 });
  for (const s of [-1, 1]) b.at({ x: s * (L - 1.1), y: deck + 0.68 }, (c) => { c.mat('gold', gold).cylinder(0.02, 1.9, { segments: 6 }); c.at(0.02, 1.88, 0, (d) => turkishFlag(d, 0.6)); });
}

/** Guests of the fish boats on the quay: low tables with red stools and big parasols, w x d metres. Seats are `sit.<table>.<n>`. */
export function fishStools(b: ModelBuilderApi, o: { w?: number; d?: number; step?: number; parasols?: boolean; color?: string } = {}): void {
  const { w = 9, d = 4, step = 1.8, parasols = true, color = '#b3241f' } = o, nx = Math.max(1, Math.floor(w / step)), nz = Math.max(1, Math.floor(d / step));
  let n = 0;
  for (const z of spread(nz, step)) for (const x of spread(nx, step)) {
    n++;
    b.at({ x: x + b.random(-0.12, 0.12), z: z + b.random(-0.12, 0.12), ry: b.random(-0.4, 0.4) }, (c) => tableSet(c, { style: 'low', anchor: `sit.${n}` }));
  }
  if (parasols) for (const x of spread(Math.max(1, Math.round(w / 3.8)), 3.8)) b.at(x, 0, 0, (c) => { parasol(c, { w: 3.2, color }); c.light([0, 2, 0], { color: '#ffd9a0', intensity: 45, range: 7, when: 'night' }); if (b.lod < 2) c.mat('lamp').sphere(0.07, { x: 0.1, y: 1.95, segments: 6 }); });
}
